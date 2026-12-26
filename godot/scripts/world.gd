extends Node3D

signal interactable_changed

const ASSET := "res://assets/"

var doors: Array = []
var npcs: Array = []
var spawn_position: Vector3 = Vector3(0.0, 0.76, 10.0)
var spawn_yaw: float = 0.0

var _mats: Dictionary = {}


func build(location_id: String) -> void:
	for child in get_children():
		child.queue_free()
	doors.clear()
	npcs.clear()
	await get_tree().process_frame

	match location_id:
		"town":
			_build_town()
		"safe_haven":
			_build_safe_haven()
		"garden":
			_build_garden()
		"library":
			_build_library()
		"community_kitchen":
			_build_kitchen()
		"riverside":
			_build_riverside()
		"overlook":
			_build_overlook()
		"workshop":
			_build_workshop()
		_:
			_build_town()
	interactable_changed.emit()


func nearest_interactable(from: Vector3, max_distance: float = 3.2) -> Dictionary:
	var best: Dictionary = {}
	var best_dist := max_distance
	for door in doors:
		if not is_instance_valid(door):
			continue
		var dist: float = from.distance_to(door.global_position)
		if dist < best_dist:
			best_dist = dist
			best = {"kind": "door", "node": door, "id": str(door.get_meta("target")), "label": str(door.get_meta("label"))}
	for npc in npcs:
		if not is_instance_valid(npc):
			continue
		var dist: float = from.distance_to(npc.global_position)
		if dist < best_dist:
			best_dist = dist
			best = {"kind": "npc", "node": npc, "id": str(npc.character_id), "label": str(npc.display_name)}
	return best


func _build_town() -> void:
	spawn_position = Vector3(0.0, 0.76, 11.0)
	spawn_yaw = 0.0
	_ground(Vector3(0, -0.12, 0), Vector3(78, 0.24, 78), Color(0.33, 0.42, 0.26))
	_path_strip(Vector3(0, 0.01, 0), Vector3(5.2, 0.08, 42))
	_path_strip(Vector3(0, 0.01, -2), Vector3(28, 0.08, 4.4))
	_path_strip(Vector3(-10, 0.01, 8), Vector3(4.2, 0.08, 16))
	_path_strip(Vector3(12, 0.01, 6), Vector3(4.2, 0.08, 18))

	_backdrop("bg-town-path.jpg", Vector3(0, 9.5, -26), Vector2(58, 30))
	_hills()

	_cottage(Vector3(-11.5, 0, -6.5), 0.35, "Safe Haven", "safe_haven", Color(0.62, 0.54, 0.44))
	_cottage(Vector3(11.8, 0, -7.2), -0.4, "Lantern Library", "library", Color(0.58, 0.5, 0.42))
	_cottage(Vector3(-13.2, 0, 8.4), 0.9, "Community Kitchen", "community_kitchen", Color(0.6, 0.5, 0.4))
	_cottage(Vector3(13.4, 0, 8.8), -0.95, "Open Workshop", "workshop", Color(0.56, 0.48, 0.4))
	_garden_gate(Vector3(-8.5, 0, -16.5))
	_path_marker(Vector3(9.5, 0, -16.8), "Riverside Path", "riverside")
	_path_marker(Vector3(0.0, 0, -20.5), "Hill Overlook", "overlook")

	_tree(Vector3(-18, 0, -12), 1.15)
	_tree(Vector3(18.5, 0, -13), 1.3)
	_tree(Vector3(-20, 0, 4), 1.0)
	_tree(Vector3(20, 0, 2), 1.2)
	_tree(Vector3(-6, 0, 16), 0.9)
	_tree(Vector3(7, 0, 17), 1.05)
	_stone_wall(Vector3(-16, 0, -2), Vector3(0.45, 1.1, 10))
	_stone_wall(Vector3(16.5, 0, -1), Vector3(0.45, 1.1, 10))
	_lantern(Vector3(-3.2, 0, 4))
	_lantern(Vector3(3.2, 0, 4))
	_lantern(Vector3(-3.2, 0, -8))
	_lantern(Vector3(3.2, 0, -8))
	_flowers(Vector3(-4.5, 0, 7.5))
	_flowers(Vector3(4.8, 0, 6.2))
	_label_world(Vector3(0, 3.2, 13.2), "Hopeforth Town")


func _build_safe_haven() -> void:
	spawn_position = Vector3(0.0, 0.76, 2.0)
	spawn_yaw = 0.0
	_room(Color(0.5, 0.42, 0.34), Color(0.38, 0.3, 0.24))
	_backdrop("bg-safe-haven.jpg", Vector3(0, 2.4, -6.85), Vector2(13.4, 7.2))
	_warm_light(Vector3(0.2, 2.2, -0.2), Color(1.0, 0.82, 0.55), 2.2, 10.0)
	_box(Vector3(-3.4, 0.55, -1.6), Vector3(1.5, 1.1, 1.4), Color(0.55, 0.46, 0.34), true)
	_box(Vector3(-3.4, 1.2, -1.85), Vector3(1.5, 0.7, 0.28), Color(0.5, 0.42, 0.32), true)
	_box(Vector3(0.2, 0.42, -0.4), Vector3(1.8, 0.18, 1.1), Color(0.4, 0.27, 0.16), true)
	_box(Vector3(0.2, 0.22, -0.4), Vector3(0.18, 0.44, 0.18), Color(0.32, 0.22, 0.14), true)
	_box(Vector3(0.55, 0.56, -0.35), Vector3(0.42, 0.08, 0.32), Color(0.28, 0.22, 0.16), false)
	_cyl(Vector3(-0.35, 0.7, -0.25), 0.12, 0.38, Color(0.18, 0.16, 0.12), false)
	_box(Vector3(3.6, 1.1, 1.8), Vector3(0.7, 2.2, 1.6), Color(0.36, 0.24, 0.14), true)
	_add_npc("alex", "Alex", Vector3(1.8, 0.76, -2.2), Color(0.42, 0.52, 0.36), Color(0.72, 0.55, 0.4))
	_exit_door(Vector3(0, 0, 6.6), "Town path")


func _build_garden() -> void:
	spawn_position = Vector3(0.0, 0.76, 4.0)
	spawn_yaw = 0.0
	_ground(Vector3(0, -0.12, 0), Vector3(22, 0.24, 22), Color(0.3, 0.4, 0.24))
	_path_strip(Vector3(0, 0.01, 1.5), Vector3(3.2, 0.08, 12))
	_backdrop("bg-quiet-garden.jpg", Vector3(0, 6.2, -9.6), Vector2(22, 12))
	_stone_wall(Vector3(-8.5, 0, 0), Vector3(0.5, 1.3, 16))
	_stone_wall(Vector3(8.5, 0, 0), Vector3(0.5, 1.3, 16))
	_stone_wall(Vector3(0, 0, -8.2), Vector3(17.4, 1.3, 0.5))
	_tree(Vector3(3.4, 0, -2.2), 1.45)
	_box(Vector3(3.2, 0.42, 0.4), Vector3(2.2, 0.16, 0.7), Color(0.4, 0.28, 0.16), true)
	_box(Vector3(2.3, 0.22, 0.4), Vector3(0.16, 0.44, 0.6), Color(0.32, 0.22, 0.12), true)
	_box(Vector3(4.1, 0.22, 0.4), Vector3(0.16, 0.44, 0.6), Color(0.32, 0.22, 0.12), true)
	_flowers(Vector3(-3.5, 0, -1.5))
	_flowers(Vector3(-2.2, 0, 2.4))
	_flowers(Vector3(5.2, 0, 2.8))
	_add_npc("mira", "Mira", Vector3(1.4, 0.76, -1.4), Color(0.62, 0.38, 0.28), Color(0.78, 0.58, 0.42))
	_exit_door(Vector3(0, 0, 8.4), "Town path")


func _build_library() -> void:
	spawn_position = Vector3(0.0, 0.76, 2.0)
	spawn_yaw = 0.0
	_room(Color(0.46, 0.38, 0.3), Color(0.32, 0.24, 0.18))
	_backdrop("source-village.jpg", Vector3(0, 2.5, -6.85), Vector2(8.5, 4.6))
	_warm_light(Vector3(1.2, 2.0, -0.6), Color(1.0, 0.8, 0.5), 2.0, 9.0)
	_box(Vector3(-5.2, 1.5, -1.5), Vector3(0.5, 3.0, 6.5), Color(0.34, 0.22, 0.14), true)
	_box(Vector3(5.2, 1.5, -1.5), Vector3(0.5, 3.0, 6.5), Color(0.34, 0.22, 0.14), true)
	_box(Vector3(0, 0.55, -0.6), Vector3(3.4, 0.16, 1.3), Color(0.42, 0.28, 0.16), true)
	_cyl(Vector3(1.2, 0.95, -0.6), 0.08, 0.7, Color(0.85, 0.7, 0.35), false)
	_sphere(Vector3(1.2, 1.35, -0.6), 0.16, Color(1.0, 0.82, 0.45), false, true)
	_add_npc("jun", "Jun", Vector3(-1.3, 0.76, -2.0), Color(0.28, 0.3, 0.34), Color(0.7, 0.56, 0.44))
	_exit_door(Vector3(0, 0, 6.6), "Town path")


func _build_kitchen() -> void:
	spawn_position = Vector3(0.0, 0.76, 2.0)
	spawn_yaw = 0.0
	_room(Color(0.52, 0.44, 0.34), Color(0.4, 0.32, 0.24))
	_backdrop("bg-town-path.jpg", Vector3(0, 2.5, -6.85), Vector2(8.5, 4.6))
	_warm_light(Vector3(0, 2.2, 0), Color(1.0, 0.8, 0.52), 2.0, 9.0)
	_box(Vector3(-3.8, 0.7, -2.4), Vector3(3.2, 1.4, 1.1), Color(0.45, 0.32, 0.2), true)
	_box(Vector3(3.6, 0.7, -2.2), Vector3(2.6, 1.4, 1.1), Color(0.45, 0.32, 0.2), true)
	_cyl(Vector3(-3.2, 1.55, -2.3), 0.16, 0.28, Color(0.55, 0.55, 0.58), false)
	_cyl(Vector3(0.2, 0.7, 0.4), 0.7, 0.12, Color(0.5, 0.36, 0.22), true)
	_add_npc("rowan", "Rowan", Vector3(-1.6, 0.76, -1.6), Color(0.28, 0.36, 0.48), Color(0.7, 0.54, 0.4))
	_add_npc("jordan", "Jordan", Vector3(1.8, 0.76, -1.4), Color(0.3, 0.46, 0.46), Color(0.62, 0.46, 0.34))
	_exit_door(Vector3(0, 0, 6.6), "Town path")


func _build_riverside() -> void:
	spawn_position = Vector3(0.0, 0.76, 4.0)
	spawn_yaw = 0.0
	_ground(Vector3(0, -0.12, 2), Vector3(24, 0.24, 18), Color(0.34, 0.4, 0.26))
	_box(Vector3(0, -0.02, -5.5), Vector3(24, 0.08, 6.5), Color(0.28, 0.42, 0.5), false)
	_path_strip(Vector3(0, 0.01, 2.2), Vector3(4.0, 0.08, 12))
	_backdrop("source-village.jpg", Vector3(0, 7, -12), Vector2(28, 14))
	_sphere(Vector3(-3.2, 0.18, -2.4), 0.35, Color(0.5, 0.48, 0.44), true)
	_sphere(Vector3(2.6, 0.16, -2.8), 0.28, Color(0.48, 0.46, 0.42), true)
	_tree(Vector3(-7, 0, 1), 1.1)
	_tree(Vector3(7.2, 0, 0.4), 1.2)
	_add_npc("elena", "Elena", Vector3(0.8, 0.76, -1.2), Color(0.55, 0.38, 0.42), Color(0.74, 0.58, 0.46))
	_exit_door(Vector3(0, 0, 8.2), "Town path")


func _build_overlook() -> void:
	spawn_position = Vector3(0.0, 0.76, 4.2)
	spawn_yaw = 0.0
	_ground(Vector3(0, -0.12, 0), Vector3(22, 0.24, 22), Color(0.36, 0.4, 0.28))
	_box(Vector3(0, 0.18, -1.5), Vector3(10, 0.36, 8), Color(0.4, 0.38, 0.3), true)
	_backdrop("bg-town-path.jpg", Vector3(0, 7.2, -11), Vector2(26, 14))
	_stone_wall(Vector3(0, 0.7, -5.4), Vector3(10, 0.7, 0.4))
	_tree(Vector3(-6.5, 0, 2), 1.0)
	_add_npc("soren", "Soren", Vector3(0.4, 0.76, -2.0), Color(0.4, 0.46, 0.32), Color(0.7, 0.54, 0.4))
	_exit_door(Vector3(0, 0, 8.4), "Town path")


func _build_workshop() -> void:
	spawn_position = Vector3(0.0, 0.76, 2.0)
	spawn_yaw = 0.0
	_room(Color(0.48, 0.4, 0.32), Color(0.34, 0.26, 0.18))
	_backdrop("source-village.jpg", Vector3(0, 2.5, -6.85), Vector2(8.5, 4.6))
	_warm_light(Vector3(0, 2.2, 0), Color(1.0, 0.78, 0.5), 1.8, 9.0)
	_box(Vector3(-4.8, 1.6, -2.5), Vector3(0.2, 2.4, 3.2), Color(0.4, 0.3, 0.2), true)
	_box(Vector3(0.2, 0.5, -1.2), Vector3(1.6, 0.14, 1.0), Color(0.42, 0.28, 0.16), true)
	_cyl(Vector3(1.6, 0.4, -0.4), 0.28, 0.8, Color(0.38, 0.26, 0.16), true)
	_add_npc("kai", "Kai", Vector3(-0.8, 0.76, -2.0), Color(0.46, 0.34, 0.24), Color(0.68, 0.5, 0.36))
	_exit_door(Vector3(0, 0, 6.6), "Town path")


func _room(wall: Color, floor_color: Color) -> void:
	_ground(Vector3(0, -0.12, 0), Vector3(14.4, 0.24, 14.4), floor_color)
	_box(Vector3(0, 1.7, -7.05), Vector3(14.4, 3.4, 0.3), wall, true)
	_box(Vector3(0, 1.7, 7.05), Vector3(14.4, 3.4, 0.3), wall, true)
	_box(Vector3(-7.05, 1.7, 0), Vector3(0.3, 3.4, 14.4), wall, true)
	_box(Vector3(7.05, 1.7, 0), Vector3(0.3, 3.4, 14.4), wall, true)
	_box(Vector3(0, 3.5, 0), Vector3(14.4, 0.2, 14.4), wall.darkened(0.15), true)


func _cottage(pos: Vector3, yaw: float, label: String, target: String, wall: Color) -> void:
	var root := Node3D.new()
	root.position = pos
	root.rotation.y = yaw
	add_child(root)
	_box_on(root, Vector3(0, 1.5, 0), Vector3(5.4, 3.0, 4.6), wall, true)
	_box_on(root, Vector3(0, 3.35, 0), Vector3(6.0, 0.7, 5.2), Color(0.22, 0.24, 0.28), true)
	_box_on(root, Vector3(0, 3.85, 0), Vector3(4.4, 0.45, 3.6), Color(0.2, 0.22, 0.26), false)
	_box_on(root, Vector3(0, 1.05, 2.32), Vector3(1.15, 2.1, 0.12), Color(0.28, 0.18, 0.1), false)
	_box_on(root, Vector3(-1.6, 1.7, 2.32), Vector3(0.9, 0.9, 0.08), Color(1.0, 0.78, 0.42), false, true)
	_box_on(root, Vector3(1.6, 1.7, 2.32), Vector3(0.9, 0.9, 0.08), Color(1.0, 0.78, 0.42), false, true)
	_box_on(root, Vector3(1.8, 3.7, -1.2), Vector3(0.5, 1.2, 0.5), Color(0.4, 0.36, 0.32), true)
	var door := _make_door(root, Vector3(0, 1.0, 3.3), target, label)
	doors.append(door)
	_label_on(root, Vector3(0, 4.5, 2.4), label)


func _garden_gate(pos: Vector3) -> void:
	var root := Node3D.new()
	root.position = pos
	add_child(root)
	_box_on(root, Vector3(-1.6, 1.1, 0), Vector3(0.45, 2.2, 0.45), Color(0.5, 0.48, 0.44), true)
	_box_on(root, Vector3(1.6, 1.1, 0), Vector3(0.45, 2.2, 0.45), Color(0.5, 0.48, 0.44), true)
	_box_on(root, Vector3(0, 2.15, 0), Vector3(3.6, 0.25, 0.3), Color(0.28, 0.22, 0.16), false)
	var door := _make_door(root, Vector3(0, 1.0, 1.1), "garden", "Quiet Garden")
	doors.append(door)
	_label_on(root, Vector3(0, 2.7, 0), "Quiet Garden")


func _path_marker(pos: Vector3, label: String, target: String) -> void:
	var root := Node3D.new()
	root.position = pos
	add_child(root)
	_box_on(root, Vector3(0, 0.7, 0), Vector3(0.18, 1.4, 0.18), Color(0.35, 0.24, 0.14), true)
	_box_on(root, Vector3(0.55, 1.25, 0), Vector3(1.2, 0.45, 0.08), Color(0.42, 0.3, 0.18), false)
	var door := _make_door(root, Vector3(0, 1.0, 0.8), target, label)
	doors.append(door)
	_label_on(root, Vector3(0, 2.0, 0), label)


func _exit_door(pos: Vector3, label: String) -> void:
	var root := Node3D.new()
	root.position = pos
	add_child(root)
	_box_on(root, Vector3(0, 1.15, 0), Vector3(1.4, 2.3, 0.16), Color(0.3, 0.2, 0.12), false)
	var door := _make_door(root, Vector3(0, 1.0, -0.8), "town", label)
	doors.append(door)
	_label_on(root, Vector3(0, 2.6, 0), "Leave for town")


func _make_door(parent: Node3D, local_pos: Vector3, target: String, label: String) -> Area3D:
	var area := Area3D.new()
	area.position = local_pos
	area.set_meta("target", target)
	area.set_meta("label", label)
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(1.8, 2.2, 1.8)
	shape.shape = box
	area.add_child(shape)
	parent.add_child(area)
	return area


func _add_npc(character_id: String, display_name: String, pos: Vector3, cloth: Color, skin: Color) -> void:
	var npc := Node3D.new()
	npc.set_script(load("res://scripts/npc.gd"))
	npc.character_id = character_id
	npc.display_name = display_name
	npc.position = pos
	add_child(npc)

	var body := MeshInstance3D.new()
	var capsule := CapsuleMesh.new()
	capsule.radius = 0.32
	capsule.height = 1.35
	body.mesh = capsule
	body.material_override = _mat(cloth)
	npc.add_child(body)

	var head := MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radius = 0.22
	sphere.height = 0.44
	head.mesh = sphere
	head.position = Vector3(0, 0.82, 0)
	head.material_override = _mat(skin)
	npc.add_child(head)

	var name_label := Label3D.new()
	name_label.text = display_name
	name_label.position = Vector3(0, 1.25, 0)
	name_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	name_label.font_size = 42
	name_label.modulate = Color(0.98, 0.94, 0.86)
	npc.add_child(name_label)
	npcs.append(npc)


func _hills() -> void:
	_sphere(Vector3(-28, -4, -34), 8, Color(0.4, 0.46, 0.34), false)
	_sphere(Vector3(30, -4, -34), 8, Color(0.38, 0.44, 0.32), false)


func _tree(pos: Vector3, scale_factor: float) -> void:
	_cyl(pos + Vector3(0, 1.1 * scale_factor, 0), 0.18 * scale_factor, 2.2 * scale_factor, Color(0.32, 0.22, 0.12), true)
	_sphere(pos + Vector3(0, 2.5 * scale_factor, 0), 1.15 * scale_factor, Color(0.28, 0.42, 0.22), false)
	_sphere(pos + Vector3(0.4 * scale_factor, 2.2 * scale_factor, 0.2), 0.8 * scale_factor, Color(0.24, 0.38, 0.2), false)


func _lantern(pos: Vector3) -> void:
	_cyl(pos + Vector3(0, 1.3, 0), 0.06, 2.6, Color(0.18, 0.16, 0.14), true)
	_box(pos + Vector3(0, 2.55, 0), Vector3(0.28, 0.34, 0.28), Color(1.0, 0.8, 0.42), false, true)
	_warm_light(pos + Vector3(0, 2.55, 0), Color(1.0, 0.78, 0.45), 1.4, 7.0)


func _warm_light(pos: Vector3, color: Color, energy: float, range: float) -> void:
	var light := OmniLight3D.new()
	light.position = pos
	light.light_color = color
	light.light_energy = energy
	light.omni_range = range
	add_child(light)


func _flowers(pos: Vector3) -> void:
	_sphere(pos + Vector3(0, 0.18, 0), 0.22, Color(0.62, 0.38, 0.55), false)
	_sphere(pos + Vector3(0.28, 0.16, 0.1), 0.16, Color(0.7, 0.5, 0.62), false)
	_sphere(pos + Vector3(-0.22, 0.15, 0.16), 0.14, Color(0.55, 0.42, 0.6), false)


func _stone_wall(pos: Vector3, size: Vector3) -> void:
	_box(pos + Vector3(0, size.y * 0.5, 0), size, Color(0.5, 0.48, 0.44), true)


func _path_strip(pos: Vector3, size: Vector3) -> void:
	_box(pos, size, Color(0.46, 0.4, 0.34), false)


func _ground(pos: Vector3, size: Vector3, color: Color) -> void:
	_box(pos, size, color, true)


func _backdrop(filename: String, pos: Vector3, size: Vector2) -> void:
	var mesh := MeshInstance3D.new()
	var quad := QuadMesh.new()
	quad.size = size
	mesh.mesh = quad
	mesh.position = pos
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	var tex := _tex(filename)
	if tex:
		mat.albedo_texture = tex
	else:
		mat.albedo_color = Color(0.85, 0.62, 0.4)
	mesh.material_override = mat
	add_child(mesh)


func _label_world(pos: Vector3, text: String) -> void:
	var label := Label3D.new()
	label.text = text
	label.position = pos
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.font_size = 56
	label.modulate = Color(0.98, 0.93, 0.82)
	add_child(label)


func _label_on(parent: Node3D, pos: Vector3, text: String) -> void:
	var label := Label3D.new()
	label.text = text
	label.position = pos
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.font_size = 40
	label.modulate = Color(0.98, 0.93, 0.82)
	parent.add_child(label)


func _box(pos: Vector3, size: Vector3, color: Color, collide: bool, glow: bool = false) -> void:
	_box_on(self, pos, size, color, collide, glow)


func _box_on(parent: Node, pos: Vector3, size: Vector3, color: Color, collide: bool, glow: bool = false) -> void:
	var mesh_i := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh_i.mesh = mesh
	mesh_i.position = pos
	mesh_i.material_override = _mat(color, glow)
	parent.add_child(mesh_i)
	if collide:
		var body := StaticBody3D.new()
		body.position = pos
		var shape := CollisionShape3D.new()
		var box := BoxShape3D.new()
		box.size = size
		shape.shape = box
		body.add_child(shape)
		parent.add_child(body)


func _cyl(pos: Vector3, radius: float, height: float, color: Color, collide: bool) -> void:
	var mesh_i := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mesh_i.mesh = mesh
	mesh_i.position = pos
	mesh_i.material_override = _mat(color)
	add_child(mesh_i)
	if collide:
		var body := StaticBody3D.new()
		body.position = pos
		var shape := CollisionShape3D.new()
		var cyl := CylinderShape3D.new()
		cyl.radius = radius
		cyl.height = height
		shape.shape = cyl
		body.add_child(shape)
		add_child(body)


func _sphere(pos: Vector3, radius: float, color: Color, collide: bool, glow: bool = false) -> void:
	var mesh_i := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mesh_i.mesh = mesh
	mesh_i.position = pos
	mesh_i.material_override = _mat(color, glow)
	add_child(mesh_i)
	if collide:
		var body := StaticBody3D.new()
		body.position = pos
		var shape := CollisionShape3D.new()
		var sph := SphereShape3D.new()
		sph.radius = radius
		shape.shape = sph
		body.add_child(shape)
		add_child(body)


func _mat(color: Color, glow: bool = false) -> StandardMaterial3D:
	var key := "%s-%s" % [color.to_html(), glow]
	if _mats.has(key):
		return _mats[key]
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.85
	if glow:
		mat.emission_enabled = true
		mat.emission = color
		mat.emission_energy_multiplier = 1.6
	_mats[key] = mat
	return mat


func _tex(filename: String) -> Texture2D:
	var path := ASSET + filename
	if ResourceLoader.exists(path):
		return load(path)
	return null
