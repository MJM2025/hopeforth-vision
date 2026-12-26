extends CanvasLayer

signal begin_requested(player_name: String)
signal load_requested
signal save_requested

var disclaimer: Label
var stats: Label
var location_label: Label
var hint: Label
var prompt: Label
var notice: Label
var start_panel: PanelContainer
var title_art: TextureRect
var name_edit: LineEdit
var begin_button: Button
var load_button: Button
var dialogue_panel: PanelContainer
var portrait: TextureRect
var speaker_label: Label
var dialogue_text: Label
var choices_box: VBoxContainer
var continue_button: Button
var techniques_panel: PanelContainer
var techniques_list: VBoxContainer
var technique_result: Label
var journal_panel: PanelContainer
var journal_text: RichTextLabel
var journal_edit: LineEdit
var crisis_panel: PanelContainer
var buttons: HBoxContainer
var fade: ColorRect

var nearby_prompt: String = ""


func _ready() -> void:
	_build_ui()
	disclaimer.text = "Hopeforth Vision is a fictional game. It is not therapy, diagnosis, or a substitute for professional care. If you are in crisis, contact local emergency services or a crisis line (988 in the US)."
	GameState.stats_changed.connect(_refresh_stats)
	GameState.journal_changed.connect(_refresh_journal)
	GameState.notice.connect(_show_notice)
	GameState.location_changed.connect(_on_location_changed)
	begin_button.pressed.connect(_on_begin)
	load_button.pressed.connect(func() -> void: load_requested.emit())
	continue_button.pressed.connect(_on_continue)
	_build_techniques()
	_refresh_stats()
	_refresh_journal()
	_set_play_ui(false)
	start_panel.visible = true
	title_art.visible = true
	dialogue_panel.visible = false
	techniques_panel.visible = false
	journal_panel.visible = false
	crisis_panel.visible = false
	prompt.visible = false
	notice.visible = false
	load_button.visible = GameState.has_save()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _unhandled_input(event: InputEvent) -> void:
	if not GameState.started:
		return
	if GameState.dialogue_open():
		if event is InputEventKey and event.pressed and not event.echo:
			var key := event as InputEventKey
			if key.physical_keycode >= KEY_1 and key.physical_keycode <= KEY_9:
				_choose(int(key.physical_keycode - KEY_0))
				get_viewport().set_input_as_handled()
			elif key.physical_keycode == KEY_ENTER or key.physical_keycode == KEY_SPACE:
				if continue_button.visible:
					_on_continue()
					get_viewport().set_input_as_handled()
		return
	if event is InputEventKey and event.pressed and not event.echo:
		var play_key := event as InputEventKey
		if play_key.physical_keycode == KEY_T:
			_toggle_techniques()
		elif play_key.physical_keycode == KEY_J:
			_toggle_journal()
		elif play_key.physical_keycode == KEY_C:
			_toggle_crisis()
		elif play_key.physical_keycode == KEY_F5:
			save_requested.emit()
		elif play_key.physical_keycode == KEY_F9:
			load_requested.emit()


func set_nearby_prompt(text: String) -> void:
	nearby_prompt = text
	if text.is_empty() or GameState.dialogue_open() or GameState.menu_open:
		prompt.visible = false
	else:
		prompt.text = text
		prompt.visible = true


func show_dialogue(view: Dictionary) -> void:
	dialogue_panel.visible = true
	speaker_label.text = str(view.get("speaker", "Narrator"))
	dialogue_text.text = str(view.get("text", ""))
	_set_portrait(speaker_label.text)
	for child in choices_box.get_children():
		child.queue_free()
	var choices: Array = view.get("choices", [])
	continue_button.visible = choices.is_empty()
	continue_button.text = "Close" if choices.is_empty() else "Continue"
	for i in choices.size():
		var choice: Dictionary = choices[i]
		var button := Button.new()
		button.text = "%d. %s" % [i + 1, str(choice.get("text", ""))]
		button.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		var index := i + 1
		button.pressed.connect(func() -> void: _choose(index))
		choices_box.add_child(button)
	var notices: Array = view.get("notices", [])
	if not notices.is_empty():
		_show_notice("\n".join(notices))
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	prompt.visible = false


func hide_dialogue() -> void:
	dialogue_panel.visible = false
	if GameState.started and not GameState.menu_open:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func hide_title() -> void:
	start_panel.visible = false
	title_art.visible = false
	_set_play_ui(true)
	_refresh_stats()
	_refresh_journal()
	_on_location_changed(GameState.current_location)


func fade_to(alpha: float, duration: float = 0.25) -> void:
	var tween := create_tween()
	tween.tween_property(fade, "color:a", alpha, duration)
	await tween.finished


func _on_begin() -> void:
	begin_requested.emit(name_edit.text)


func _choose(index: int) -> void:
	var view := GameState.choose(index)
	if bool(view.get("invalid", false)):
		return
	show_dialogue(view)


func _on_continue() -> void:
	GameState.close_dialogue()
	hide_dialogue()


func _toggle_techniques() -> void:
	if GameState.dialogue_open():
		return
	var open := not techniques_panel.visible
	_close_menus()
	techniques_panel.visible = open
	GameState.menu_open = open
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if open else Input.MOUSE_MODE_CAPTURED


func _toggle_journal() -> void:
	if GameState.dialogue_open():
		return
	var open := not journal_panel.visible
	_close_menus()
	journal_panel.visible = open
	GameState.menu_open = open
	_refresh_journal()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if open else Input.MOUSE_MODE_CAPTURED


func _toggle_crisis() -> void:
	if GameState.dialogue_open():
		return
	var open := not crisis_panel.visible
	_close_menus()
	crisis_panel.visible = open
	GameState.menu_open = open
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if open else Input.MOUSE_MODE_CAPTURED


func _close_menus() -> void:
	techniques_panel.visible = false
	journal_panel.visible = false
	crisis_panel.visible = false
	GameState.menu_open = false
	if GameState.started and not GameState.dialogue_open():
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _on_rest() -> void:
	if GameState.dialogue_open():
		return
	_show_notice(GameState.rest())


func _on_write() -> void:
	_show_notice(GameState.add_journal(journal_edit.text))
	journal_edit.text = ""
	_refresh_journal()


func _build_techniques() -> void:
	for child in techniques_list.get_children():
		child.queue_free()
	for technique_id in GameState.techniques.keys():
		var tech: Dictionary = GameState.techniques[technique_id]
		var row := HBoxContainer.new()
		var label := Label.new()
		label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		label.text = "%s — %s" % [str(tech.get("name", technique_id)), str(tech.get("description", ""))]
		var button := Button.new()
		button.text = "Practice"
		var id := str(technique_id)
		button.pressed.connect(func() -> void:
			technique_result.text = GameState.use_technique(id)
			_refresh_stats()
		)
		row.add_child(label)
		row.add_child(button)
		techniques_list.add_child(row)


func _refresh_stats() -> void:
	stats.text = "%s   Mood %d   Energy %d   Resilience %d   Awareness %d" % [
		GameState.player_name, GameState.mood, GameState.energy, GameState.resilience, GameState.awareness
	]


func _refresh_journal() -> void:
	if GameState.journal.is_empty():
		journal_text.text = "No journal entries yet."
	else:
		journal_text.text = "\n".join(GameState.journal)


func _on_location_changed(location_id: String) -> void:
	location_label.text = GameState.location_name(location_id)


func _show_notice(text: String) -> void:
	notice.text = text
	notice.visible = not text.is_empty()


func _set_play_ui(visible_play: bool) -> void:
	stats.visible = visible_play
	location_label.visible = visible_play
	hint.visible = visible_play
	buttons.visible = visible_play
	hint.text = "WASD move   Mouse look   E talk / enter   T techniques   J journal   C crisis   F5 save   F9 load"


func _set_portrait(speaker: String) -> void:
	var key := speaker.strip_edges().to_lower()
	var path := "res://assets/portrait-%s.jpg" % key
	if ResourceLoader.exists(path):
		portrait.texture = load(path)
		portrait.visible = true
	else:
		portrait.texture = null
		portrait.visible = false


func _build_ui() -> void:
	var root := Control.new()
	root.name = "Root"
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	title_art = TextureRect.new()
	title_art.name = "TitleArt"
	title_art.set_anchors_preset(Control.PRESET_FULL_RECT)
	title_art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	title_art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	title_art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if ResourceLoader.exists("res://assets/title-hopeforth.jpg"):
		title_art.texture = load("res://assets/title-hopeforth.jpg")
	root.add_child(title_art)

	disclaimer = _label()
	disclaimer.name = "Disclaimer"
	disclaimer.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	disclaimer.set_anchors_preset(Control.PRESET_TOP_WIDE)
	disclaimer.offset_left = 16
	disclaimer.offset_right = -16
	disclaimer.offset_top = 8
	disclaimer.offset_bottom = 56
	root.add_child(disclaimer)

	stats = _label()
	stats.name = "Stats"
	stats.set_anchors_preset(Control.PRESET_TOP_WIDE)
	stats.offset_left = 16
	stats.offset_right = -16
	stats.offset_top = 58
	stats.offset_bottom = 82
	root.add_child(stats)

	location_label = _label()
	location_label.name = "Location"
	location_label.set_anchors_preset(Control.PRESET_TOP_WIDE)
	location_label.offset_left = 16
	location_label.offset_right = -16
	location_label.offset_top = 82
	location_label.offset_bottom = 106
	root.add_child(location_label)

	hint = _label()
	hint.name = "Hint"
	hint.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	hint.offset_left = 16
	hint.offset_right = -16
	hint.offset_top = -36
	hint.offset_bottom = -12
	root.add_child(hint)

	prompt = _label()
	prompt.name = "Prompt"
	prompt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	prompt.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	prompt.offset_left = -260
	prompt.offset_right = 260
	prompt.offset_top = -80
	prompt.offset_bottom = -52
	root.add_child(prompt)

	notice = _label()
	notice.name = "Notice"
	notice.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	notice.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	notice.offset_left = 16
	notice.offset_right = -16
	notice.offset_top = -120
	notice.offset_bottom = -84
	root.add_child(notice)

	buttons = HBoxContainer.new()
	buttons.name = "Buttons"
	buttons.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	buttons.offset_left = -620
	buttons.offset_right = -16
	buttons.offset_top = 108
	buttons.offset_bottom = 144
	root.add_child(buttons)
	_add_button(buttons, "Techniques", _toggle_techniques)
	_add_button(buttons, "Journal", _toggle_journal)
	_add_button(buttons, "Rest", _on_rest)
	_add_button(buttons, "Save", func() -> void: save_requested.emit())
	_add_button(buttons, "Load", func() -> void: load_requested.emit())
	_add_button(buttons, "Crisis", _toggle_crisis)

	start_panel = _panel("StartPanel")
	start_panel.set_anchors_preset(Control.PRESET_CENTER)
	start_panel.offset_left = -280
	start_panel.offset_right = 280
	start_panel.offset_top = -40
	start_panel.offset_bottom = 210
	root.add_child(start_panel)
	var start_box := _panel_box(start_panel)
	var title := _label()
	title.text = "Hopeforth"
	start_box.add_child(title)
	var start_copy := _label()
	start_copy.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	start_copy.text = "Walk the town, enter quiet places, and talk with the people who live here. This is not therapy. If you are in crisis, contact local emergency services or 988 in the US."
	start_box.add_child(start_copy)
	name_edit = LineEdit.new()
	name_edit.placeholder_text = "Traveler"
	start_box.add_child(name_edit)
	begin_button = Button.new()
	begin_button.text = "Begin"
	start_box.add_child(begin_button)
	load_button = Button.new()
	load_button.text = "Load save"
	start_box.add_child(load_button)

	dialogue_panel = _panel("DialoguePanel")
	dialogue_panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	dialogue_panel.offset_left = 40
	dialogue_panel.offset_right = -40
	dialogue_panel.offset_top = -320
	dialogue_panel.offset_bottom = -128
	root.add_child(dialogue_panel)
	var dialogue_margin := MarginContainer.new()
	dialogue_margin.add_theme_constant_override("margin_left", 12)
	dialogue_margin.add_theme_constant_override("margin_right", 12)
	dialogue_margin.add_theme_constant_override("margin_top", 12)
	dialogue_margin.add_theme_constant_override("margin_bottom", 12)
	dialogue_panel.add_child(dialogue_margin)
	var dialogue_row := HBoxContainer.new()
	dialogue_row.add_theme_constant_override("separation", 12)
	dialogue_margin.add_child(dialogue_row)
	portrait = TextureRect.new()
	portrait.custom_minimum_size = Vector2(120, 160)
	portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	dialogue_row.add_child(portrait)
	var dialogue_box := VBoxContainer.new()
	dialogue_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	dialogue_row.add_child(dialogue_box)
	speaker_label = _label()
	dialogue_box.add_child(speaker_label)
	dialogue_text = _label()
	dialogue_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	dialogue_box.add_child(dialogue_text)
	choices_box = VBoxContainer.new()
	dialogue_box.add_child(choices_box)
	continue_button = Button.new()
	continue_button.text = "Close"
	dialogue_box.add_child(continue_button)

	techniques_panel = _panel("TechniquesPanel")
	techniques_panel.set_anchors_preset(Control.PRESET_CENTER)
	techniques_panel.offset_left = -320
	techniques_panel.offset_right = 320
	techniques_panel.offset_top = -220
	techniques_panel.offset_bottom = 220
	root.add_child(techniques_panel)
	var tech_box := _panel_box(techniques_panel)
	var tech_title := _label()
	tech_title.text = "Optional practices, not treatments"
	tech_box.add_child(tech_title)
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(0, 260)
	tech_box.add_child(scroll)
	techniques_list = VBoxContainer.new()
	techniques_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(techniques_list)
	technique_result = _label()
	technique_result.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	tech_box.add_child(technique_result)
	_add_button(tech_box, "Close", _close_menus)

	journal_panel = _panel("JournalPanel")
	journal_panel.set_anchors_preset(Control.PRESET_CENTER)
	journal_panel.offset_left = -280
	journal_panel.offset_right = 280
	journal_panel.offset_top = -200
	journal_panel.offset_bottom = 200
	root.add_child(journal_panel)
	var journal_box := _panel_box(journal_panel)
	var journal_title := _label()
	journal_title.text = "Journal"
	journal_box.add_child(journal_title)
	journal_text = RichTextLabel.new()
	journal_text.custom_minimum_size = Vector2(0, 220)
	journal_text.fit_content = false
	journal_box.add_child(journal_text)
	var row := HBoxContainer.new()
	journal_box.add_child(row)
	journal_edit = LineEdit.new()
	journal_edit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	journal_edit.placeholder_text = "One honest sentence"
	row.add_child(journal_edit)
	_add_button(row, "Write", _on_write)
	_add_button(journal_box, "Close", _close_menus)

	crisis_panel = _panel("CrisisPanel")
	crisis_panel.set_anchors_preset(Control.PRESET_CENTER)
	crisis_panel.offset_left = -260
	crisis_panel.offset_right = 260
	crisis_panel.offset_top = -120
	crisis_panel.offset_bottom = 120
	root.add_child(crisis_panel)
	var crisis_box := _panel_box(crisis_panel)
	var crisis_copy := _label()
	crisis_copy.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	crisis_copy.text = "If you are in crisis, this game cannot help in an emergency. Contact local emergency services or a crisis line (e.g. 988 in the US). This project is fictional and is not therapy."
	crisis_box.add_child(crisis_copy)
	_add_button(crisis_box, "Close", _close_menus)

	fade = ColorRect.new()
	fade.name = "Fade"
	fade.set_anchors_preset(Control.PRESET_FULL_RECT)
	fade.color = Color(0.05, 0.04, 0.03, 0.0)
	fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(fade)


func _label() -> Label:
	var label := Label.new()
	label.add_theme_color_override("font_color", Color(0.95, 0.93, 0.88))
	label.add_theme_color_override("font_outline_color", Color(0.08, 0.1, 0.09))
	label.add_theme_constant_override("outline_size", 4)
	return label


func _panel(node_name: String) -> PanelContainer:
	var panel := PanelContainer.new()
	panel.name = node_name
	panel.mouse_filter = Control.MOUSE_FILTER_STOP
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.1, 0.12, 0.11, 0.92)
	style.corner_radius_top_left = 8
	style.corner_radius_top_right = 8
	style.corner_radius_bottom_left = 8
	style.corner_radius_bottom_right = 8
	style.content_margin_left = 8
	style.content_margin_right = 8
	style.content_margin_top = 8
	style.content_margin_bottom = 8
	panel.add_theme_stylebox_override("panel", style)
	return panel


func _panel_box(panel: PanelContainer) -> VBoxContainer:
	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 12)
	margin.add_theme_constant_override("margin_right", 12)
	margin.add_theme_constant_override("margin_top", 12)
	margin.add_theme_constant_override("margin_bottom", 12)
	panel.add_child(margin)
	var box := VBoxContainer.new()
	margin.add_child(box)
	return box


func _add_button(parent: Node, text: String, callback: Callable) -> Button:
	var button := Button.new()
	button.text = text
	button.pressed.connect(callback)
	parent.add_child(button)
	return button
