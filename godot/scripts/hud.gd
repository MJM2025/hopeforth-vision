extends CanvasLayer

var disclaimer: Label
var stats: Label
var hint: Label
var prompt: Label
var notice: Label
var start_panel: PanelContainer
var name_edit: LineEdit
var begin_button: Button
var dialogue_panel: PanelContainer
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

var nearby_npc_name: String = ""


func _ready() -> void:
	_build_ui()
	disclaimer.text = "Hopeforth Vision is a fictional game. It is not therapy, diagnosis, or a substitute for professional care. If you are in crisis, contact local emergency services or a crisis line (988 in the US)."
	GameState.stats_changed.connect(_refresh_stats)
	GameState.journal_changed.connect(_refresh_journal)
	GameState.notice.connect(_show_notice)
	begin_button.pressed.connect(_on_begin)
	continue_button.pressed.connect(_on_continue)
	_build_techniques()
	_refresh_stats()
	_refresh_journal()
	_set_play_ui(false)
	start_panel.visible = true
	dialogue_panel.visible = false
	techniques_panel.visible = false
	journal_panel.visible = false
	crisis_panel.visible = false
	prompt.visible = false
	notice.visible = false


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


func set_nearby_npc(npc_name: String) -> void:
	nearby_npc_name = npc_name
	if npc_name.is_empty() or GameState.dialogue_open() or GameState.menu_open:
		prompt.visible = false
	else:
		prompt.text = "Press E to talk with %s" % npc_name
		prompt.visible = true


func show_dialogue(view: Dictionary) -> void:
	dialogue_panel.visible = true
	speaker_label.text = str(view.get("speaker", "Narrator"))
	dialogue_text.text = str(view.get("text", ""))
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


func _on_begin() -> void:
	GameState.start_game(name_edit.text)
	start_panel.visible = false
	_set_play_ui(true)
	_refresh_stats()
	_refresh_journal()
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	_show_notice("Welcome, %s. Walk with WASD. Talk with Alex by pressing E." % GameState.player_name)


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


func _show_notice(text: String) -> void:
	notice.text = text
	notice.visible = not text.is_empty()


func _set_play_ui(visible_play: bool) -> void:
	stats.visible = visible_play
	hint.visible = visible_play
	buttons.visible = visible_play
	hint.text = "WASD move   Mouse look   E talk   T techniques   J journal   C crisis"


func _build_ui() -> void:
	var root := Control.new()
	root.name = "Root"
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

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
	prompt.offset_left = -220
	prompt.offset_right = 220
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
	buttons.offset_left = -420
	buttons.offset_right = -16
	buttons.offset_top = 84
	buttons.offset_bottom = 120
	root.add_child(buttons)
	_add_button(buttons, "Techniques", _toggle_techniques)
	_add_button(buttons, "Journal", _toggle_journal)
	_add_button(buttons, "Rest", _on_rest)
	_add_button(buttons, "Crisis", _toggle_crisis)

	start_panel = _panel("StartPanel")
	start_panel.set_anchors_preset(Control.PRESET_CENTER)
	start_panel.offset_left = -260
	start_panel.offset_right = 260
	start_panel.offset_top = -150
	start_panel.offset_bottom = 150
	root.add_child(start_panel)
	var start_box := _panel_box(start_panel)
	var title := _label()
	title.text = "Hopeforth Vision"
	start_box.add_child(title)
	var start_copy := _label()
	start_copy.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	start_copy.text = "A quiet room, one conversation, and optional practices. This is not therapy. If you are in crisis, contact local emergency services or 988 in the US."
	start_box.add_child(start_copy)
	name_edit = LineEdit.new()
	name_edit.placeholder_text = "Traveler"
	start_box.add_child(name_edit)
	begin_button = Button.new()
	begin_button.text = "Begin"
	start_box.add_child(begin_button)

	dialogue_panel = _panel("DialoguePanel")
	dialogue_panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	dialogue_panel.offset_left = 80
	dialogue_panel.offset_right = -80
	dialogue_panel.offset_top = -280
	dialogue_panel.offset_bottom = -128
	root.add_child(dialogue_panel)
	var dialogue_box := _panel_box(dialogue_panel)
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
