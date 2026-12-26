extends Node3D

@onready var player: CharacterBody3D = $Player
@onready var hud: CanvasLayer = $HUD
@onready var camera: Camera3D = $Player/SpringArm3D/Camera3D
@onready var world: Node3D = $World
@onready var sun: DirectionalLight3D = $Sun
@onready var world_env: WorldEnvironment = $WorldEnvironment

var verify_mode: bool = false
var demo_mode: bool = false
var traveling: bool = false
var current_interactable: Dictionary = {}


func _ready() -> void:
	_setup_environment()
	hud.begin_requested.connect(_on_begin)
	hud.load_requested.connect(_on_load)
	hud.save_requested.connect(_on_save)
	verify_mode = OS.get_cmdline_user_args().has("--verify")
	demo_mode = OS.get_cmdline_user_args().has("--demo")
	if verify_mode or demo_mode:
		call_deferred("_run_scripted_play")


func _setup_environment() -> void:
	var env := Environment.new()
	var sky := Sky.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.38, 0.52, 0.74)
	sky_mat.sky_horizon_color = Color(0.98, 0.72, 0.42)
	sky_mat.ground_bottom_color = Color(0.28, 0.24, 0.18)
	sky_mat.ground_horizon_color = Color(0.72, 0.52, 0.34)
	sky.sky_material = sky_mat
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.55
	env.fog_enabled = true
	env.fog_light_color = Color(0.92, 0.74, 0.52)
	env.fog_density = 0.004
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	world_env.environment = env
	sun.light_color = Color(1.0, 0.82, 0.58)
	sun.light_energy = 1.15
	sun.shadow_enabled = false
	sun.rotation_degrees = Vector3(-28, 40, 0)


func _process(_delta: float) -> void:
	if not GameState.started or traveling:
		hud.set_nearby_prompt("")
		return
	current_interactable = world.nearest_interactable(player.global_position)
	if current_interactable.is_empty() or GameState.dialogue_open():
		hud.set_nearby_prompt("")
	elif str(current_interactable.get("kind", "")) == "npc":
		hud.set_nearby_prompt("Press E to talk with %s" % str(current_interactable.get("label", "")))
	else:
		hud.set_nearby_prompt("Press E to enter %s" % str(current_interactable.get("label", "")))


func _unhandled_input(event: InputEvent) -> void:
	if not GameState.started or GameState.dialogue_open() or GameState.menu_open or traveling:
		return
	if event is InputEventKey and event.pressed and not event.echo:
		var key := event as InputEventKey
		if key.physical_keycode == KEY_E:
			_try_interact()


func _on_begin(player_name: String) -> void:
	GameState.start_game(player_name)
	await _enter_location(GameState.current_location, false)
	hud.hide_title()
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	hud._show_notice("Welcome, %s. Walk the town with WASD. Enter a doorway or talk with E." % GameState.player_name)


func _on_save() -> void:
	if not GameState.started:
		return
	hud._show_notice(GameState.save_game())


func _on_load() -> void:
	var result := GameState.load_game()
	if result != "Loaded.":
		hud._show_notice(result)
		return
	if GameState.dialogue_open():
		GameState.close_dialogue()
		hud.hide_dialogue()
	hud._close_menus()
	await _enter_location(GameState.current_location, false)
	hud.hide_title()
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	hud._show_notice("Loaded. You are in %s." % GameState.location_name())


func _try_interact() -> void:
	current_interactable = world.nearest_interactable(player.global_position)
	if current_interactable.is_empty():
		return
	if str(current_interactable.get("kind", "")) == "npc":
		var view := GameState.talk_to(str(current_interactable.get("id", "")))
		if bool(view.get("ok", false)):
			hud.show_dialogue(view)
		else:
			hud._show_notice(str(view.get("text", "No conversation available right now.")))
		return
	var target := str(current_interactable.get("id", ""))
	await _travel(target)


func _travel(location_id: String) -> void:
	if traveling:
		return
	traveling = true
	player.scripted_move = Vector2.ZERO
	await hud.fade_to(1.0, 0.22)
	var message := GameState.travel_to(location_id)
	await _enter_location(GameState.current_location, false)
	hud._show_notice(message)
	await hud.fade_to(0.0, 0.22)
	traveling = false


func _enter_location(location_id: String, _unused: bool = false) -> void:
	await world.build(location_id)
	player.place_at(world.spawn_position, world.spawn_yaw)
	await get_tree().physics_frame
	await get_tree().process_frame


func _run_scripted_play() -> void:
	var shot_dir := OS.get_environment("HOPEFORTH_SHOT_DIR")
	if shot_dir.is_empty():
		shot_dir = "/tmp/hopeforth-godot-rpg"
	DirAccess.make_dir_recursive_absolute(shot_dir)

	await get_tree().process_frame
	await get_tree().create_timer(1.4 if demo_mode else 0.8).timeout
	await _save_shot(shot_dir.path_join("01-title.png"))

	await _on_begin("Traveler")
	await get_tree().create_timer(1.2 if demo_mode else 0.5).timeout
	await _save_shot(shot_dir.path_join("02-town.png"))

	var start_player := player.global_position
	var start_camera := camera.global_position
	player.scripted_move = Vector2(0.0, 1.0)
	for _i in 36:
		await get_tree().physics_frame
	player.scripted_move = Vector2.ZERO
	await get_tree().physics_frame
	var moved := player.global_position.distance_to(start_player) > 0.8
	var camera_followed := camera.global_position.distance_to(start_camera) > 0.4
	await _save_shot(shot_dir.path_join("03-walk.png"))
	if demo_mode:
		await get_tree().create_timer(0.6).timeout

	await _walk_toward(_door_position("safe_haven"), 2.2)
	await _save_shot(shot_dir.path_join("04-haven-door.png"))
	if demo_mode:
		await get_tree().create_timer(0.7).timeout
	await _travel("safe_haven")
	await get_tree().create_timer(1.0 if demo_mode else 0.35).timeout
	var entered := GameState.current_location == "safe_haven"
	await _save_shot(shot_dir.path_join("05-safe-haven.png"))

	await _walk_toward(_npc_position("alex"), 1.6)
	await _try_interact()
	await get_tree().process_frame
	await get_tree().create_timer(0.25).timeout
	var talked: bool = GameState.dialogue_open() and hud.dialogue_panel.visible
	var speaker_ok: bool = hud.speaker_label.text == "Alex"
	var portrait_ok: bool = hud.portrait.visible and hud.portrait.texture != null
	await _save_shot(shot_dir.path_join("06-talk-alex.png"))
	if demo_mode:
		await get_tree().create_timer(1.2).timeout

	if talked:
		var view := GameState.choose(1)
		hud.show_dialogue(view)
		await get_tree().process_frame
		await get_tree().create_timer(1.1 if demo_mode else 0.35).timeout
		await _save_shot(shot_dir.path_join("07-alex-choice.png"))
		GameState.close_dialogue()
		hud.hide_dialogue()

	var kept_systems := GameState.has_flag("met_alex")
	var tech_msg := GameState.use_technique("grounding_5_4_3_2_1")
	var technique_ok := tech_msg.begins_with("You practiced")
	hud._toggle_techniques()
	await get_tree().create_timer(0.3).timeout
	await _save_shot(shot_dir.path_join("08-techniques.png"))
	hud._close_menus()

	var journal_msg := GameState.add_journal("The town is quiet enough to breathe.")
	var journal_ok := journal_msg == "Written."
	hud._toggle_journal()
	hud._refresh_stats()
	hud._refresh_journal()
	await get_tree().create_timer(0.3).timeout
	await _save_shot(shot_dir.path_join("09-journal.png"))
	hud._close_menus()

	var save_msg := GameState.save_game()
	var saved_mood := GameState.mood
	GameState.mood = 12
	var load_msg := GameState.load_game()
	var save_ok := save_msg == "Saved." and load_msg == "Loaded." and GameState.mood == saved_mood
	await _enter_location(GameState.current_location, false)

	hud._toggle_crisis()
	await get_tree().create_timer(0.3).timeout
	await _save_shot(shot_dir.path_join("10-crisis.png"))
	hud._close_menus()

	await _travel("town")
	await _walk_toward(_door_position("garden"), 2.2)
	await _travel("garden")
	await get_tree().create_timer(0.3).timeout
	await _save_shot(shot_dir.path_join("11-quiet-garden.png"))
	await _walk_toward(_npc_position("mira"), 1.6)
	await _try_interact()
	await get_tree().process_frame
	await get_tree().create_timer(0.25).timeout
	var mira_ok: bool = GameState.dialogue_open() and hud.speaker_label.text == "Mira"
	await _save_shot(shot_dir.path_join("12-talk-mira.png"))
	if GameState.dialogue_open():
		GameState.close_dialogue()
		hud.hide_dialogue()

	var title_ok := ResourceLoader.exists("res://assets/title-hopeforth.jpg")
	var town_art_ok := ResourceLoader.exists("res://assets/bg-town-path.jpg")
	var report := {
		"moved": moved,
		"camera_followed": camera_followed,
		"entered_safe_haven": entered,
		"talked": talked,
		"speaker_ok": speaker_ok,
		"portrait_ok": portrait_ok,
		"dialogue_flag": kept_systems,
		"technique_ok": technique_ok,
		"journal_ok": journal_ok,
		"save_ok": save_ok,
		"mira_ok": mira_ok,
		"title_art": title_ok,
		"town_art": town_art_ok,
		"mood": GameState.mood,
		"location": GameState.current_location,
		"disclaimer": hud.disclaimer.text,
	}
	var report_path := shot_dir.path_join("verify.json")
	var file := FileAccess.open(report_path, FileAccess.WRITE)
	if file:
		file.store_string(JSON.stringify(report, "\t"))
		file.close()

	var passed: bool = moved and camera_followed and entered and talked and speaker_ok and portrait_ok and technique_ok and journal_ok and save_ok and mira_ok
	print("HOPEFORTH_VERIFY ", JSON.stringify(report))
	print("HOPEFORTH_VERIFY_RESULT ", "PASS" if passed else "FAIL")
	await get_tree().create_timer(1.2 if demo_mode else 0.4).timeout
	get_tree().quit(0 if passed else 1)


func _walk_toward(target: Vector3, stop_distance: float) -> void:
	var guard := 0
	while player.global_position.distance_to(target) > stop_distance and guard < 240:
		var offset := target - player.global_position
		offset.y = 0.0
		if offset.length() < 0.05:
			break
		var dir := offset.normalized()
		var cam_basis := Basis(Vector3.UP, player.camera_yaw)
		var local := cam_basis.inverse() * dir
		player.scripted_move = Vector2(local.x, -local.z)
		await get_tree().physics_frame
		guard += 1
	player.scripted_move = Vector2.ZERO
	await get_tree().physics_frame


func _door_position(target: String) -> Vector3:
	for door in world.doors:
		if is_instance_valid(door) and str(door.get_meta("target")) == target:
			return door.global_position
	return player.global_position


func _npc_position(character_id: String) -> Vector3:
	for npc in world.npcs:
		if is_instance_valid(npc) and str(npc.character_id) == character_id:
			return npc.global_position
	return player.global_position


func _save_shot(path: String) -> void:
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var image := get_viewport().get_texture().get_image()
	if image:
		image.save_png(path)
