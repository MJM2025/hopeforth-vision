extends Node

signal stats_changed
signal dialogue_changed
signal journal_changed
signal notice(text: String)
signal location_changed(location_id: String)

const DATA_DIR := "res://data/"
const SAVE_PATH := "user://hopeforth-saves.json"
const DIALOGUE_MAP := {
	"alex": "alex_first_meeting",
	"jordan": "jordan_boundaries",
	"mira": "mira_anxiety",
	"rowan": "rowan_boundaries",
	"soren": "soren_self_compassion",
	"jun": "jun_inner_critic",
	"elena": "elena_grief",
	"kai": "kai_pacing",
}

var locations: Dictionary = {}
var characters: Dictionary = {}
var dialogues: Dictionary = {}
var techniques: Dictionary = {}
var quest_defs: Dictionary = {}

var player_name: String = "Traveler"
var mood: int = 50
var energy: int = 70
var resilience: int = 40
var awareness: int = 30
var relationships: Dictionary = {}
var journal: Array = []
var completed_quests: Array = []
var active_techniques: Array = []
var flags: Array = []
var visited: Array = []

var current_location: String = "town"
var active_quests: Dictionary = {}

var current_dialogue: String = ""
var current_node: String = ""
var dialogue_notices: Array = []

var started: bool = false
var menu_open: bool = false


func _ready() -> void:
	locations = _load_json("locations.json")
	characters = _load_json("characters.json")
	dialogues = _load_json("dialogues.json")
	techniques = _load_json("techniques.json")
	quest_defs = _load_json("quests.json")


func start_game(name: String = "Traveler") -> void:
	player_name = name.strip_edges()
	if player_name.is_empty():
		player_name = "Traveler"
	mood = 50
	energy = 70
	resilience = 40
	awareness = 30
	relationships = {}
	journal = []
	completed_quests = []
	active_techniques = []
	flags = []
	visited = []
	current_location = "town"
	active_quests = {}
	current_dialogue = ""
	current_node = ""
	started = true
	menu_open = false
	_autostart_quests()
	mark_visited(current_location)
	note_action("visit", current_location)
	journal.append("Arrived on the Hopeforth town path.")
	stats_changed.emit()
	journal_changed.emit()
	location_changed.emit(current_location)


func blocks_movement() -> bool:
	return (not started) or menu_open or dialogue_open()


func dialogue_open() -> bool:
	return not current_dialogue.is_empty()


func clamp_stat(value: int, min_value: int = 0, max_value: int = 100) -> int:
	return clampi(value, min_value, max_value)


func adjust_mood(amount: int, reason: String = "") -> void:
	var old := mood
	mood = clamp_stat(mood + amount)
	if not reason.is_empty():
		journal.append("Mood %d → %d: %s" % [old, mood, reason])
		journal_changed.emit()
	stats_changed.emit()


func adjust_energy(amount: int) -> void:
	energy = clamp_stat(energy + amount)
	stats_changed.emit()


func adjust_resilience(amount: int) -> void:
	resilience = clamp_stat(resilience + amount)
	stats_changed.emit()


func adjust_awareness(amount: int) -> void:
	awareness = clamp_stat(awareness + amount)
	stats_changed.emit()


func set_flag(flag: String) -> void:
	if not flag.is_empty() and not flags.has(flag):
		flags.append(flag)


func has_flag(flag: String) -> bool:
	return flags.has(flag)


func mark_visited(location_id: String) -> void:
	if not location_id.is_empty() and not visited.has(location_id):
		visited.append(location_id)


func location_name(location_id: String = "") -> String:
	var loc_id := location_id if not location_id.is_empty() else current_location
	if locations.has(loc_id):
		return str(locations[loc_id].get("name", loc_id))
	return loc_id


func travel_to(location_id: String) -> String:
	if not locations.has(location_id):
		return "That path is not open."
	if location_id == current_location:
		return "You are already here."
	current_location = location_id
	var first_visit := not visited.has(location_id)
	mark_visited(location_id)
	note_action("visit", location_id)
	if first_visit:
		journal.append("Visited %s." % location_name(location_id))
		journal_changed.emit()
	location_changed.emit(current_location)
	stats_changed.emit()
	return "You arrive at %s." % location_name(location_id)


func save_game(slot: String = "autosave") -> String:
	var saves := _read_saves()
	saves[slot] = to_save()
	var file := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file == null:
		return "Could not write a save."
	file.store_string(JSON.stringify(saves, "\t"))
	file.close()
	return "Saved."


func load_game(slot: String = "autosave") -> String:
	var saves := _read_saves()
	if not saves.has(slot):
		return "No save found."
	var data = saves[slot]
	if typeof(data) != TYPE_DICTIONARY:
		return "Save file is damaged."
	from_save(data)
	return "Loaded."


func has_save(slot: String = "autosave") -> bool:
	return _read_saves().has(slot)


func to_save() -> Dictionary:
	return {
		"name": player_name,
		"mood": mood,
		"energy": energy,
		"resilience": resilience,
		"awareness": awareness,
		"relationships": relationships.duplicate(true),
		"journal": journal.duplicate(),
		"completed_quests": completed_quests.duplicate(),
		"active_techniques": active_techniques.duplicate(),
		"flags": flags.duplicate(),
		"visited": visited.duplicate(),
		"current_location": current_location,
		"quests": {"active": active_quests.duplicate(true)},
	}


func from_save(data: Dictionary) -> void:
	player_name = str(data.get("name", "Traveler"))
	mood = clamp_stat(int(data.get("mood", 50)))
	energy = clamp_stat(int(data.get("energy", 70)))
	resilience = clamp_stat(int(data.get("resilience", 40)))
	awareness = clamp_stat(int(data.get("awareness", 30)))
	relationships = data.get("relationships", {})
	if typeof(relationships) != TYPE_DICTIONARY:
		relationships = {}
	journal = data.get("journal", [])
	if typeof(journal) != TYPE_ARRAY:
		journal = []
	completed_quests = data.get("completed_quests", [])
	if typeof(completed_quests) != TYPE_ARRAY:
		completed_quests = []
	active_techniques = data.get("active_techniques", [])
	if typeof(active_techniques) != TYPE_ARRAY:
		active_techniques = []
	flags = data.get("flags", [])
	if typeof(flags) != TYPE_ARRAY:
		flags = []
	visited = data.get("visited", [])
	if typeof(visited) != TYPE_ARRAY:
		visited = []
	current_location = str(data.get("current_location", "town"))
	if not locations.has(current_location):
		current_location = "town"
	active_quests = {}
	var quests_block = data.get("quests", {})
	if typeof(quests_block) == TYPE_DICTIONARY:
		var active = quests_block.get("active", {})
		if typeof(active) == TYPE_DICTIONARY:
			active_quests = active
	current_dialogue = ""
	current_node = ""
	started = true
	menu_open = false
	stats_changed.emit()
	journal_changed.emit()
	location_changed.emit(current_location)


func _read_saves() -> Dictionary:
	if not FileAccess.file_exists(SAVE_PATH):
		return {}
	var file := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if file == null:
		return {}
	var parsed = JSON.parse_string(file.get_as_text())
	if typeof(parsed) != TYPE_DICTIONARY:
		return {}
	return parsed


func add_journal(entry: String) -> String:
	var text := entry.strip_edges()
	if text.is_empty():
		return "Write a sentence first."
	journal.append(text)
	adjust_awareness(2)
	note_action("journal")
	journal_changed.emit()
	return "Written."


func use_technique(technique_id: String) -> String:
	if not techniques.has(technique_id):
		return "Technique not found."
	var tech: Dictionary = techniques[technique_id]
	var cost := int(tech.get("energy_cost", 0))
	if energy < cost:
		return "You're too tired right now. Rest first."
	adjust_energy(-cost)
	adjust_mood(int(tech.get("mood_boost", 0)), "Used %s" % str(tech.get("name", technique_id)))
	if not active_techniques.has(technique_id):
		active_techniques.append(technique_id)
	note_action("technique", technique_id)
	var note := str(tech.get("note", "This is an optional practice, not a treatment."))
	return "You practiced %s.\n%s\n(%s)" % [str(tech.get("name", technique_id)), str(tech.get("prompt", "")), note]


func rest() -> String:
	adjust_energy(25)
	adjust_mood(5, "Rested")
	return "You rest. Energy recovers a little. Rest is allowed."


func hard_moment() -> String:
	adjust_mood(-8, "A hard moment")
	return "A heavy feeling passes through. It is okay to notice it. You can rest, try a technique, talk with someone, or open Crisis if you need real-world help."


func talk_to(character_id: String) -> Dictionary:
	if not characters.has(character_id):
		return {"ok": false, "text": "No conversation available right now."}
	var character: Dictionary = characters[character_id]
	if str(character.get("location", "")) != current_location:
		return {"ok": false, "text": "%s isn't here." % str(character.get("name", character_id))}
	var dialogue_id := str(DIALOGUE_MAP.get(character_id, character.get("dialogue", "")))
	var later := str(character.get("later_dialogue", ""))
	var threshold := int(character.get("later_relationship", 12))
	var flag := str(character.get("later_flag", ""))
	var rel := int(relationships.get(character_id, 0))
	if not later.is_empty() and (rel >= threshold or (not flag.is_empty() and has_flag(flag))):
		dialogue_id = later
	if dialogue_id.is_empty() or not start_dialogue(dialogue_id):
		return {"ok": false, "text": "No conversation available right now."}
	note_action("talk", character_id)
	return show_current()


func start_dialogue(dialogue_id: String, start_node: String = "start") -> bool:
	if not dialogues.has(dialogue_id):
		return false
	current_dialogue = dialogue_id
	current_node = start_node
	dialogue_notices = []
	return true


func show_current() -> Dictionary:
	if current_dialogue.is_empty() or current_node.is_empty():
		return {"ok": false, "ended": true, "speaker": "", "text": "No active dialogue.", "choices": [], "notices": []}
	var tree: Dictionary = dialogues.get(current_dialogue, {})
	var node: Dictionary = tree.get(current_node, {})
	_apply_effects(node.get("effects", {}))
	var choices := available_choices()
	var ended := choices.is_empty() and bool(node.get("is_end", false))
	var view := {
		"ok": true,
		"speaker": str(node.get("speaker", "Narrator")),
		"text": str(node.get("text", "")),
		"choices": choices,
		"ended": ended,
		"notices": dialogue_notices.duplicate(),
	}
	dialogue_notices = []
	if ended:
		current_dialogue = ""
		current_node = ""
	dialogue_changed.emit()
	stats_changed.emit()
	return view


func choose(index: int) -> Dictionary:
	var choices := available_choices()
	if choices.is_empty() or index < 1 or index > choices.size():
		return {"ok": false, "invalid": true, "text": "Invalid choice.", "choices": choices, "ended": false, "notices": []}
	var choice: Dictionary = choices[index - 1]
	_apply_effects(choice.get("effects", {}))
	current_node = str(choice.get("next", ""))
	return show_current()


func close_dialogue() -> void:
	current_dialogue = ""
	current_node = ""
	dialogue_changed.emit()


func available_choices() -> Array:
	if current_dialogue.is_empty() or current_node.is_empty():
		return []
	var tree: Dictionary = dialogues.get(current_dialogue, {})
	var node: Dictionary = tree.get(current_node, {})
	var result: Array = []
	for choice in node.get("choices", []):
		if typeof(choice) != TYPE_DICTIONARY:
			continue
		if _eval_condition(choice.get("condition", null)):
			result.append(choice)
	return result


func _autostart_quests() -> void:
	for quest_id in quest_defs.keys():
		var quest: Dictionary = quest_defs[quest_id]
		if bool(quest.get("auto_start", false)) and not completed_quests.has(quest_id):
			start_quest(str(quest_id))


func start_quest(quest_id: String) -> String:
	if not quest_defs.has(quest_id):
		return ""
	if completed_quests.has(quest_id) or active_quests.has(quest_id):
		return ""
	active_quests[quest_id] = {"current_step": 0}
	return "Quest started: %s" % str(quest_defs[quest_id].get("title", quest_id))


func current_step_text(quest_id: String) -> String:
	if not active_quests.has(quest_id) or not quest_defs.has(quest_id):
		return ""
	var steps: Array = quest_defs[quest_id].get("steps", [])
	var index := int(active_quests[quest_id].get("current_step", 0))
	if index >= 0 and index < steps.size():
		var step = steps[index]
		if typeof(step) == TYPE_DICTIONARY:
			return str(step.get("text", ""))
		return str(step)
	return ""


func advance_quest(quest_id: String) -> Array:
	var messages: Array = []
	if completed_quests.has(quest_id):
		return messages
	if not active_quests.has(quest_id):
		var started_msg := start_quest(quest_id)
		if started_msg.is_empty():
			return messages
		messages.append(started_msg)
	var quest: Dictionary = quest_defs.get(quest_id, {})
	var steps: Array = quest.get("steps", [])
	var step_text := current_step_text(quest_id)
	if not step_text.is_empty():
		messages.append("Quest update (%s): %s" % [str(quest.get("title", quest_id)), step_text])
	active_quests[quest_id]["current_step"] = int(active_quests[quest_id].get("current_step", 0)) + 1
	if int(active_quests[quest_id]["current_step"]) >= steps.size():
		messages.append_array(complete_quest(quest_id))
	return messages


func complete_quest(quest_id: String) -> Array:
	var messages: Array = []
	if not quest_defs.has(quest_id) or completed_quests.has(quest_id):
		return messages
	var quest: Dictionary = quest_defs[quest_id]
	active_quests.erase(quest_id)
	completed_quests.append(quest_id)
	var rewards: Dictionary = quest.get("rewards", {})
	if rewards.has("mood"):
		adjust_mood(int(rewards["mood"]), "Completed %s" % str(quest.get("title", quest_id)))
	if rewards.has("energy"):
		adjust_energy(int(rewards["energy"]))
	if rewards.has("resilience"):
		adjust_resilience(int(rewards["resilience"]))
	if rewards.has("awareness"):
		adjust_awareness(int(rewards["awareness"]))
	messages.append("Quest complete: %s" % str(quest.get("title", quest_id)))
	if not rewards.is_empty():
		messages.append("A quiet sense of progress settles in.")
	return messages


func note_action(action: String, target: String = "") -> Array:
	var messages: Array = []
	for quest_id in active_quests.keys():
		var quest: Dictionary = quest_defs.get(quest_id, {})
		var steps: Array = quest.get("steps", [])
		var index := int(active_quests[quest_id].get("current_step", 0))
		if index >= steps.size():
			continue
		var step = steps[index]
		if typeof(step) != TYPE_DICTIONARY:
			continue
		var req: Dictionary = step.get("advance_on", {})
		if str(req.get("action", "")) != action:
			continue
		var expected := str(req.get("target", ""))
		if not expected.is_empty() and expected != target:
			continue
		messages.append_array(advance_quest(str(quest_id)))
	for message in messages:
		notice.emit(str(message))
	return messages


func _eval_condition(condition) -> bool:
	if condition == null:
		return true
	var text := str(condition).strip_edges()
	if text.is_empty():
		return true
	if text.begins_with("mood"):
		return _compare_stat(mood, text.substr(4).strip_edges())
	if text.begins_with("energy"):
		return _compare_stat(energy, text.substr(6).strip_edges())
	if text.begins_with("resilience"):
		return _compare_stat(resilience, text.substr(10).strip_edges())
	if text.begins_with("awareness"):
		return _compare_stat(awareness, text.substr(9).strip_edges())
	if text.begins_with("relationship."):
		var parts := text.split(" ", false)
		if parts.size() < 3:
			return false
		var npc := parts[0].get_slice(".", 1)
		return _compare(int(relationships.get(npc, 0)), parts[1], int(parts[2]))
	if text.begins_with("has_technique "):
		return active_techniques.has(text.substr(14).strip_edges())
	if text.begins_with("completed_quest "):
		return completed_quests.has(text.substr(16).strip_edges())
	if text.begins_with("has_flag "):
		return has_flag(text.substr(9).strip_edges())
	if text.begins_with("location "):
		return current_location == text.substr(9).strip_edges()
	return false


func _compare_stat(value: int, remainder: String) -> bool:
	var parts := remainder.split(" ", false)
	if parts.size() < 2:
		return false
	return _compare(value, parts[0], int(parts[1]))


func _compare(a: int, op: String, b: int) -> bool:
	match op:
		">=":
			return a >= b
		"<=":
			return a <= b
		">":
			return a > b
		"<":
			return a < b
		"==":
			return a == b
		_:
			return false


func _apply_effects(effects) -> void:
	if typeof(effects) != TYPE_DICTIONARY:
		return
	for key in effects.keys():
		var value = effects[key]
		var name := str(key)
		if name == "mood":
			adjust_mood(int(value), "Dialogue effect")
		elif name == "energy":
			adjust_energy(int(value))
		elif name == "resilience":
			adjust_resilience(int(value))
		elif name == "awareness":
			adjust_awareness(int(value))
		elif name.begins_with("relationship."):
			var npc := name.get_slice(".", 1)
			var current := int(relationships.get(npc, 0))
			relationships[npc] = clamp_stat(current + int(value), -100, 100)
			stats_changed.emit()
		elif name == "add_technique":
			var tech_id := str(value)
			if not active_techniques.has(tech_id):
				active_techniques.append(tech_id)
		elif name == "journal":
			journal.append(str(value))
			journal_changed.emit()
		elif name == "set_flag":
			set_flag(str(value))
		elif name == "start_quest":
			var msg := start_quest(str(value))
			if not msg.is_empty():
				dialogue_notices.append(msg)
		elif name == "advance_quest":
			dialogue_notices.append_array(advance_quest(str(value)))
		elif name == "complete_quest":
			dialogue_notices.append_array(complete_quest(str(value)))


func _load_json(filename: String) -> Dictionary:
	var path := DATA_DIR + filename
	if not FileAccess.file_exists(path):
		push_error("Missing " + path)
		return {}
	var file := FileAccess.open(path, FileAccess.READ)
	if file == null:
		push_error("Could not open " + path)
		return {}
	var parsed = JSON.parse_string(file.get_as_text())
	if typeof(parsed) != TYPE_DICTIONARY:
		push_error("Invalid JSON in " + path)
		return {}
	return parsed
