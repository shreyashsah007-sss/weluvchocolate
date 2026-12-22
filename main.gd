extends Node2D

@onready var buttons = [$Choco1, $Choco2, $Choco3]
@onready var score_label = $ScoreLabel
@onready var lives_label = $LivesLabel
@onready var status_label = $StatusLabel

@export var wrapped_tex: Texture2D
@export var choco_tex: Texture2D
@export var spice_tex: Texture2D
@export var rock_tex: Texture2D

const SLOT_X = [220.0, 486.0, 752.0]
const SLOT_Y = 320.0

var contents = ["choco", "spice", "rock"]
var can_pick = false
var is_game_over = false
var score = 0
var streak = 0
var lives = 3
var round_num = 1

var mihi_taunts = [
	"Mihi: 'Go ahead Meghana, pick one... totally safe!'",
	"Mihi: 'I definitely didn't put a rock in the middle one.'",
	"Mihi: 'Freshly wrapped! Totally not Carolina Reaper chili!'",
	"Mihi: 'Hands off my stash, Meghana!'"
]

func _ready():
	for i in range(buttons.size()):
		buttons[i].pressed.connect(_on_choco_picked.bind(i))
	start_game()

func start_game():
	score = 0
	streak = 0
	lives = 3
	round_num = 1
	is_game_over = false
	position = Vector2.ZERO
	update_ui()
	start_round()

func _process(_delta):
	if is_game_over:
		if Input.is_action_just_pressed("ui_accept"):
			start_game()
		return

	if can_pick:
		if Input.is_key_pressed(KEY_1):
			_on_choco_picked(get_button_at_slot(0))
		elif Input.is_key_pressed(KEY_2):
			_on_choco_picked(get_button_at_slot(1))
		elif Input.is_key_pressed(KEY_3):
			_on_choco_picked(get_button_at_slot(2))

func get_button_at_slot(slot_idx: int) -> int:
	var target_x = SLOT_X[slot_idx]
	var best_idx = 0
	var best_dist = 99999.0
	for i in range(3):
		var d = abs(buttons[i].position.x - target_x)
		if d < best_dist:
			best_dist = d
			best_idx = i
	return best_idx

func start_round():
	if is_game_over:
		return
		
	can_pick = false
	
	# Reset positions cleanly
	for i in range(3):
		buttons[i].position = Vector2(SLOT_X[i], SLOT_Y)
		buttons[i].disabled = true
	
	# Round 4+ gets spicy: 2 traps, only 1 real chocolate!
	if round_num >= 4:
		contents = ["choco", "spice", "rock"] if randf() > 0.5 else ["choco", "spice", "spice"]
	else:
		contents = ["choco", "spice", "rock"]
	contents.shuffle()
	
	status_label.text = "ROUND " + str(round_num) + ": Track the real chocolate!"
	
	# Step 1: Show what is inside
	for i in range(3):
		show_item(buttons[i], contents[i])
		
	await get_tree().create_timer(1.0).timeout
	if is_game_over:
		return
		
	# Step 2: Wrap them up!
	for i in range(3):
		show_wrapped(buttons[i])
		
	status_label.text = "Mihi is shuffling the table..."
	
	# Step 3: Physical cup-shuffle swaps!
	var swaps = min(3 + round_num, 8)
	var swap_speed = max(0.14, 0.32 - (round_num * 0.02))
	
	for s in range(swaps):
		var a = randi() % 3
		var b = (a + 1 + (randi() % 2)) % 3
		await swap_buttons(buttons[a], buttons[b], swap_speed)
		if is_game_over:
			return
			
	for b in buttons:
		b.disabled = false
		
	can_pick = true
	status_label.text = mihi_taunts[randi() % mihi_taunts.size()] + "\n(Click or press 1, 2, 3)"

func swap_buttons(btn_a: Button, btn_b: Button, duration: float):
	var pos_a = btn_a.position
	var pos_b = btn_b.position
	var tween = create_tween().set_parallel(true)
	# Arc slightly up/down so they don't just overlap flatly
	tween.tween_property(btn_a, "position", pos_b, duration).set_trans(Tween.TRANS_SINE)
	tween.tween_property(btn_b, "position", pos_a, duration).set_trans(Tween.TRANS_SINE)
	await tween.finished

func _on_choco_picked(index: int):
	if not can_pick or is_game_over:
		return
		
	can_pick = false
	for b in buttons:
		b.disabled = true
		
	for i in range(3):
		show_item(buttons[i], contents[i])
		
	var picked = contents[index]
	
	if picked == "choco":
		streak += 1
		var pts = 100 * streak
		score += pts
		round_num += 1
		status_label.text = "Meghana: 'SO GOOD!' (+" + str(pts) + " | " + str(streak) + "x Streak!)"
		if has_node("ChocoSound") and $ChocoSound.stream != null:
			$ChocoSound.play()
			
	elif picked == "spice":
		streak = 0
		lives -= 1
		round_num += 1
		status_label.text = "Meghana: 'WATER!! MY TONGUE IS ON FIRE!!' (-1 Heart)"
		shake_screen(12.0)
		if has_node("SpiceSound") and $SpiceSound.stream != null:
			$SpiceSound.play()
			
	elif picked == "rock":
		streak = 0
		lives = 0
		status_label.text = "CRACK!! Meghana bit a literal ROCK! Mihi wins!\nFinal Score: " + str(score) + " | Press SPACE to play again"
		shake_screen(22.0)
		if has_node("RockSound") and $RockSound.stream != null:
			$RockSound.play()
		end_game()
		return
		
	update_ui()
	
	if lives <= 0:
		status_label.text = "Meghana passed out from the spice! Mihi wins!\nFinal Score: " + str(score) + " | Press SPACE to play again"
		end_game()
		return
		
	await get_tree().create_timer(1.4).timeout
	start_round()

func shake_screen(intensity: float):
	var tween = create_tween()
	for i in range(6):
		var offset = Vector2(randf_range(-intensity, intensity), randf_range(-intensity, intensity))
		tween.tween_property(self, "position", offset, 0.04)
	tween.tween_property(self, "position", Vector2.ZERO, 0.04)

func show_wrapped(btn: Button):
	if wrapped_tex != null:
		btn.icon = wrapped_tex
		btn.text = ""
	else:
		btn.icon = null
		btn.text = "WRAPPED\nCHOCO"
		btn.modulate = Color(0.65, 0.38, 0.2)

func show_item(btn: Button, item_type: String):
	btn.modulate = Color.WHITE
	if item_type == "choco":
		if choco_tex != null:
			btn.icon = choco_tex
			btn.text = ""
		else:
			btn.text = "REAL\nCHOCO!"
			btn.modulate = Color(0.45, 0.22, 0.08)
	elif item_type == "spice":
		if spice_tex != null:
			btn.icon = spice_tex
			btn.text = ""
		else:
			btn.text = "CHILI\nSPICE!"
			btn.modulate = Color.ORANGE_RED
	elif item_type == "rock":
		if rock_tex != null:
			btn.icon = rock_tex
			btn.text = ""
		else:
			btn.text = "HARD\nROCK!"
			btn.modulate = Color.DIM_GRAY

func update_ui():
	score_label.text = "Score: " + str(score) + " (" + str(streak) + "x)"
	lives_label.text = "Hearts: " + str(lives)

func end_game():
	is_game_over = true
	update_ui()
