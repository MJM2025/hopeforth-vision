extends CharacterBody3D

const SPEED := 4.5
const TURN_SPEED := 10.0
const MOUSE_SENS := 0.0028

@onready var spring_arm: SpringArm3D = $SpringArm3D

var gravity: float = float(ProjectSettings.get_setting("physics/3d/default_gravity"))
var camera_yaw: float = 0.0
var camera_pitch: float = deg_to_rad(-18.0)
var scripted_move: Vector2 = Vector2.ZERO


func _ready() -> void:
	spring_arm.add_excluded_object(get_rid())
	spring_arm.top_level = true
	var head := get_node_or_null("Head") as MeshInstance3D
	if head and head.mesh == null:
		var sphere := SphereMesh.new()
		sphere.radius = 0.22
		sphere.height = 0.44
		head.mesh = sphere
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(0.78, 0.62, 0.48)
		head.material_override = mat
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_update_camera()


func place_at(pos: Vector3, yaw: float = 0.0) -> void:
	global_position = pos
	rotation.y = yaw
	velocity = Vector3.ZERO
	camera_yaw = yaw
	_update_camera()


func _unhandled_input(event: InputEvent) -> void:
	if GameState.blocks_movement():
		return
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		camera_yaw -= event.relative.x * MOUSE_SENS
		camera_pitch = clampf(camera_pitch - event.relative.y * MOUSE_SENS, deg_to_rad(-55.0), deg_to_rad(-8.0))
	if event.is_action_pressed("ui_cancel"):
		if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		else:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= gravity * delta
	elif velocity.y < 0.0:
		velocity.y = 0.0

	var horizontal := 0.0
	var vertical := 0.0
	if scripted_move != Vector2.ZERO:
		horizontal = scripted_move.x
		vertical = scripted_move.y
	elif not GameState.blocks_movement():
		if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT):
			horizontal -= 1.0
		if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT):
			horizontal += 1.0
		if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP):
			vertical += 1.0
		if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN):
			vertical -= 1.0

	var input_dir := Vector2(horizontal, vertical)
	if input_dir.length() > 1.0:
		input_dir = input_dir.normalized()

	var cam_basis := Basis(Vector3.UP, camera_yaw)
	var direction := cam_basis * Vector3(input_dir.x, 0.0, -input_dir.y)
	if direction.length() >= 0.1:
		direction = direction.normalized()
		var target_yaw := atan2(-direction.x, -direction.z)
		rotation.y = lerp_angle(rotation.y, target_yaw, clampf(TURN_SPEED * delta, 0.0, 1.0))
		velocity.x = direction.x * SPEED
		velocity.z = direction.z * SPEED
	else:
		velocity.x = 0.0
		velocity.z = 0.0

	move_and_slide()
	_update_camera()


func _update_camera() -> void:
	spring_arm.global_position = global_position + Vector3(0.0, 1.35, 0.0)
	spring_arm.global_rotation = Vector3(camera_pitch, camera_yaw, 0.0)
