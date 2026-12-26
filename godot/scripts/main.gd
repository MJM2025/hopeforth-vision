extends Node3D

const TALK_DISTANCE := 2.4

@onready var player: CharacterBody3D = $Player
@onready var npc: Node3D = $Alex
@onready var hud: CanvasLayer = $HUD
@onready var camera: Camera3D = $Player/SpringArm3D/Camera3D

var verify_mode: bool = false


func _ready() -> void:
	verify_mode = OS.get_cmdline_user_args().has("--verify")
	if verify_mode:
		GameState.start_game("Verifier")
		hud.start_panel.visible = false
		hud._set_play_ui(true)
		hud._refresh_stats()
		call_deferred("_run_verify")


func _process(_delta: float) -> void:
	if not GameState.started:
		return
	var distance := player.global_position.distance_to(npc.global_position)
	if distance <= TALK_DISTANCE and not GameState.dialogue_open():
		hud.set_nearby_npc(str(npc.display_name))
	else:
		hud.set_nearby_npc("")


func _unhandled_input(event: InputEvent) -> void:
	if not GameState.started or GameState.dialogue_open() or GameState.menu_open:
		return
	if event is InputEventKey and event.pressed and not event.echo:
		var key := event as InputEventKey
		if key.physical_keycode == KEY_E:
			_try_talk()


func _try_talk() -> void:
	var distance := player.global_position.distance_to(npc.global_position)
	if distance > TALK_DISTANCE:
		return
	var view := GameState.talk_to(str(npc.character_id))
	if bool(view.get("ok", false)):
		hud.show_dialogue(view)


func _run_verify() -> void:
	var shot_dir := OS.get_environment("HOPEFORTH_SHOT_DIR")
	if shot_dir.is_empty():
		shot_dir = "/tmp/hopeforth-godot"
	DirAccess.make_dir_recursive_absolute(shot_dir)

	await get_tree().process_frame
	await get_tree().physics_frame
	await get_tree().create_timer(0.4).timeout

	var start_player := player.global_position
	var start_camera := camera.global_position
	player.scripted_move = Vector2(0.0, 1.0)
	for _i in 28:
		await get_tree().physics_frame
	player.scripted_move = Vector2.ZERO
	await get_tree().physics_frame

	var moved := player.global_position.distance_to(start_player) > 0.6
	var camera_followed := camera.global_position.distance_to(start_camera) > 0.4
	await _save_shot(shot_dir.path_join("01-walk.png"))

	player.global_position = npc.global_position + Vector3(0.0, 0.0, 1.6)
	player.velocity = Vector3.ZERO
	await get_tree().physics_frame
	await get_tree().process_frame
	_try_talk()
	await get_tree().process_frame
	await get_tree().create_timer(0.2).timeout
	var talked: bool = GameState.dialogue_open() and hud.dialogue_panel.visible
	var speaker_ok: bool = hud.speaker_label.text == "Alex"
	await _save_shot(shot_dir.path_join("02-talk.png"))

	if talked:
		var view := GameState.choose(1)
		hud.show_dialogue(view)
		await get_tree().process_frame
	var kept_systems := GameState.has_flag("met_alex")

	var tech_msg := GameState.use_technique("grounding_5_4_3_2_1")
	var technique_ok := tech_msg.begins_with("You practiced")
	var journal_msg := GameState.add_journal("The room feels quiet enough to breathe.")
	var journal_ok := journal_msg == "Written."
	hud._refresh_stats()
	hud._refresh_journal()
	await _save_shot(shot_dir.path_join("03-systems.png"))

	var report := {
		"moved": moved,
		"camera_followed": camera_followed,
		"talked": talked,
		"speaker_ok": speaker_ok,
		"dialogue_flag": kept_systems,
		"technique_ok": technique_ok,
		"journal_ok": journal_ok,
		"mood": GameState.mood,
		"player_delta": start_player.distance_to(player.global_position),
		"camera_delta": start_camera.distance_to(camera.global_position),
		"disclaimer": hud.disclaimer.text,
	}
	var report_path := shot_dir.path_join("verify.json")
	var file := FileAccess.open(report_path, FileAccess.WRITE)
	if file:
		file.store_string(JSON.stringify(report, "\t"))
		file.close()

	var passed: bool = moved and camera_followed and talked and speaker_ok and technique_ok and journal_ok
	print("HOPEFORTH_VERIFY ", JSON.stringify(report))
	print("HOPEFORTH_VERIFY_RESULT ", "PASS" if passed else "FAIL")
	await get_tree().create_timer(0.1).timeout
	get_tree().quit(0 if passed else 1)


func _save_shot(path: String) -> void:
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var image := get_viewport().get_texture().get_image()
	if image:
		image.save_png(path)
