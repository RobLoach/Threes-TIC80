// title: Threes
// author: Rob Loach
// desc: Port of Threes to TIC-80.
// saveid: threes
// script: js

const screenWidth = 240
const screenHeight = 136
const colors = {
	background: 2,
	zero: 3,
	one: 4,
	two: 5,
	white: 15,
	black: 0,
	twoborder: 6,
	oneborder: 14,
	threeborder: 13
}
const wall = {
	top: 0,
	left: 1,
	right: 2,
	bottom: 3
}
const controls = {
	up: 0,
	down: 1,
	left: 2,
	right: 3,
	a: 4,
	b: 5,
	x: 6,
	y: 7
}
const mouseOld = {
	x: 0,
	y: 0,
	left: false,
	right: false
}
var tiles = []
var next = 0
var deck = []
var highscore = 0
var shake = 0
const shakeSize = 1
const swipeDistance = 8
const restartButton = {
	x: 184,
	y: 120,
	width: 52,
	height: 8
}

/**
 * Starts a new game.
 */
function newGame() {
	// Clear the board state.
	tiles = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]

	// Shuffle a new deck, and draw the next card.
	deck = []
	next = drawCard()

	// Fill the board with random tiles.
	addRandomTile(1)
	addRandomTile(1)
	addRandomTile(1)
	addRandomTile(2)
	addRandomTile(2)
	addRandomTile(2)
	addRandomTile(3)
	addRandomTile(3)
	addRandomTile(3)
}

/**
 * Restarts the game, clearing the saved board.
 */
function restartGame() {
	newGame()
	saveGame()
	sfx(1)
}

/**
 * Draw the next card from the deck of four 1s, 2s and 3s, shuffling a new deck when it runs out.
 *
 * Once the board has a 48, there is a 1 in 21 chance of a bonus card between 6 and an eighth of the highest card.
 */
function drawCard() {
	var highest = 0
	for (var y = 0; y < 4; y++) {
		for (var x = 0; x < 4; x++) {
			highest = Math.max(highest, tiles[y][x])
		}
	}
	if (highest >= 48 && getRandomInt(0, 21) == 0) {
		var bonuses = []
		for (var bonus = 6; bonus <= highest / 8; bonus *= 2) {
			bonuses.push(bonus)
		}
		return bonuses[getRandomInt(0, bonuses.length)]
	}

	if (deck.length == 0) {
		deck = [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3]
		for (var i = deck.length - 1; i > 0; i--) {
			var j = getRandomInt(0, i + 1)
			var card = deck[i]
			deck[i] = deck[j]
			deck[j] = card
		}
	}
	return deck.pop()
}

/**
 * Get a random number between the two given numbers.
 */
function getRandomInt(min, max) {
  min = Math.ceil(min);
  max = Math.floor(max);
  return Math.floor(Math.random() * (max - min)) + min;
}

/**
 * Add the given value to a random available tile.
 */
function addRandomTile(val) {
	var x = getRandomInt(0, 4)
	var y = getRandomInt(0, 4)

	// Choose another tile if it's already taken.
	if (tiles[y][x] != 0) {
		return addRandomTile(val)
	}

	tiles[y][x] = val
}

/**
 * Add the next card along the given wall, in one of the given lines that moved.
 */
function addRandomTileAt(whichside, movedLines) {
	var line = movedLines[Math.floor(Math.random() * movedLines.length)]
	switch (whichside) {
		case wall.top:
			tiles[0][line] = next
			break
		case wall.bottom:
			tiles[3][line] = next
			break
		case wall.left:
			tiles[line][0] = next
			break
		case wall.right:
			tiles[line][3] = next
			break
	}
	next = drawCard()

	// Save all information to pmem()
	saveGame()
	sfx(0)
}

/**
 * Load all game information from persistent memory.
 *
 * Values are augmented by one to avoid null values.
 */
function loadGame() {
	// Tiles
	for (var y = 0; y < 4; y++) {
		for (var x = 0; x < 4; x++) {
			var val = pmem(y * 4 + x)
			if (val > 0) {
				tiles[y][x] = val - 1
			}
		}
	}

	// Highscore
	var highval = pmem(255)
	if (highval > 0) {
		highscore = highval
	}

	// Next value
	var nextval = pmem(254)
	if (nextval > 0) {
		next = nextval - 1
	}
}

/**
 * Save all game information to persistent memory.
 */
function saveGame() {
	for (var y = 0; y < 4; y++) {
		for (var x = 0; x < 4; x++) {
			pmem(y * 4 + x, tiles[y][x] + 1)
		}
	}
	pmem(255, highscore)
	pmem(254, next + 1)
}

/**
 * Check whether the two given cards can be merged together.
 */
function canMerge(a, b) {
	return (a == 1 && b == 2) || (a == 2 && b == 1) || (a == b && a >= 3)
}

/**
 * Check whether there are no moves left.
 */
function isGameOver() {
	for (var y = 0; y < 4; y++) {
		for (var x = 0; x < 4; x++) {
			if (tiles[y][x] == 0) {
				return false
			}
			if (x < 3 && canMerge(tiles[y][x], tiles[y][x + 1])) {
				return false
			}
			if (y < 3 && canMerge(tiles[y][x], tiles[y + 1][x])) {
				return false
			}
		}
	}
	return true
}

/**
 * Swap and move the given tiles. Returns whether it moved or not.
 */
function swap(currentX, currentY, nextX, nextY) {
	// Find the values of the tiles.
	var current = tiles[currentY][currentX]
	var next = tiles[nextY][nextX]

	// If there is nothing there, just move the tile.
	if (current == 0) {
		tiles[currentY][currentX] = next
		tiles[nextY][nextX] = 0
		return next != 0
	}

	// If there is something there and we can merge it, merge it.
	if (canMerge(current, next)) {
		tiles[currentY][currentX] = current + next
		tiles[nextY][nextX] = 0
		return true
	}

	return false
}

/**
 * Push tiles up.
 */
function moveUp() {
	var moved = []
	for (var y = 0; y < 3; y++) {
		for (var x = 0; x < 4; x++) {
			if (swap(x, y, x, y + 1) && moved.indexOf(x) < 0) {
				moved.push(x)
			}
		}
	}
	if (moved.length > 0) {
		return addRandomTileAt(wall.bottom, moved)
	}

	failMove()
}

/**
 * Push tiles down.
 */
function moveDown() {
	var moved = []
	for (var y = 3; y > 0; y--) {
		for (var x = 0; x < 4; x++) {
			if (swap(x, y, x, y - 1) && moved.indexOf(x) < 0) {
				moved.push(x)
			}
		}
	}
	if (moved.length > 0) {
		return addRandomTileAt(wall.top, moved)
	}

	failMove()
}

/**
 * Push tiles left.
 */
function moveLeft() {
	var moved = []
	for (var y = 0; y < 4; y++) {
		for (var x = 0; x < 3; x++) {
			if (swap(x, y, x + 1, y) && moved.indexOf(y) < 0) {
				moved.push(y)
			}
		}
	}
	if (moved.length > 0) {
		return addRandomTileAt(wall.right, moved)
	}

	failMove()
}

/**
 * Push tiles to the right.
 */
function moveRight() {
	var moved = []
	for (var y = 0; y < 4; y++) {
		for(var x = 3; x > 0; x--) {
			if (swap(x, y, x - 1, y) && moved.indexOf(y) < 0) {
				moved.push(y)
			}
		}
	}
	if (moved.length > 0) {
		return addRandomTileAt(wall.left, moved)
	}

	failMove()
}

function failMove() {
	// There's nothing to shake about once the game is over.
	if (isGameOver()) {
		return
	}
	sfx(1)
	shake = 10
}

/**
 * Retrieves the text width of the given text.
 */
function getTextWidth(text, scale, smallfont) {
	if (!scale) {
		scale = 1
	}
	if (!smallfont) {
		smallfont = false
	}
	return print(text, -999, -999, colors.background, false, scale, smallfont)
}

/**
 * Renders the game screen.
 */
function drawBoard() {
	// Board Background
	var topPadding = 2
	var width = 27
	var height = 30
	var margin = 4
	var boardWidth = width * 4 + 5 * margin
	var leftPadding = screenWidth / 2 - boardWidth / 2
	rect(leftPadding - margin, 0, boardWidth, screenHeight, colors.background)

	// Each card
	for (var y = 0; y < 4; y++) {
		for (var x = 0; x < 4; x++) {
			var val = tiles[y][x]
			var color = colors.white
			var bordercolor = colors.threeborder
			switch (val) {
				case 0:
					color = colors.zero
					bordercolor = colors.zero
					break
				case 1:
					color = colors.one
					bordercolor = colors.oneborder
					break
				case 2:
					color = colors.two
					bordercolor = colors.twoborder
					break
			}
			rect(leftPadding + x * width + x * margin, topPadding + y * height + y * margin, width, height, color)
			if (val > 0) {
				var num = val.toString()
				var numWidth = print(num, -10, -10)
				var numLeft = leftPadding + x * width + x * margin + width / 2 - numWidth / 2
				var numTop = topPadding + y * height + y * margin + height / 2 - 3
				var textColor = colors.black
				if (val == 1 || val == 2) {
					textColor = colors.white
				}
				print(val.toString(), numLeft, numTop, textColor, false, 1)

				// Border
				var lineX = leftPadding + x * width + x * margin
				var lineY = topPadding + y * height + y * margin + height - 1
				line(lineX, lineY, lineX + width - 1, lineY, bordercolor)
			}
		}
	}

	// Score
	var textHeight = 5
	var textWidth = getTextWidth("Score")
	var score = getScore()
	var leftColumnWidth = leftPadding - margin
	print("Score", leftColumnWidth / 2 - textWidth / 2, margin * 2, colors.black)
	var scoreText = score.toString()
	textWidth = getTextWidth(scoreText, 2)
	print(scoreText, leftColumnWidth / 2 - textWidth / 2, margin * 2 + 8, colors.black, false, 2)

	// Next
	textWidth = getTextWidth("Next")
	print("Next", leftColumnWidth / 2 - textWidth / 2, margin * 12, colors.black)
	var outWidth = width / 2 + margin * 2
	rect(leftColumnWidth / 2 - outWidth / 2, margin * 12 + 8, outWidth, height / 2 + margin * 2, colors.background)
	var cardcolor = colors.white
	var cardbordercolor = colors.threeborder
	switch (next) {
		case 0:
			cardcolor = colors.zero
			cardbordercolor = colors.zero
			break
		case 1:
			cardcolor = colors.one
			cardbordercolor = colors.oneborder
			break
		case 2:
			cardcolor = colors.two
			cardbordercolor = colors.twoborder
			break
	}
	var inWidth = width / 2 + margin * 2 - 4
	rect(leftColumnWidth / 2 - inWidth / 2, margin * 12 + 8 + 2, inWidth, height / 2 + margin * 2 - 4, cardcolor)
	var nextlineX = leftColumnWidth / 2 - inWidth / 2
	var nextlineY = margin * 12 + 8 + 2 + height / 2 + margin * 2 - 5
	line(nextlineX, nextlineY, nextlineX + inWidth - 1, nextlineY, cardbordercolor)
	if (next > 3) {
		textWidth = getTextWidth("+")
		print("+", leftColumnWidth / 2 - textWidth / 2, nextlineY - 10, colors.black)
	}

	// Best
	textWidth = getTextWidth("Best")
	print("Best", screenWidth - leftPadding / 2 - textWidth / 2, margin * 2, colors.black)
	var highscoreText = highscore.toString()
	textWidth = getTextWidth(highscoreText, 2)
	print(highscoreText, screenWidth - leftPadding / 2 - textWidth / 2, margin * 2 + 8, colors.black, false, 2)

	// Restart
	spr(1, restartButton.x, restartButton.y, 1)
	print("Restart", restartButton.x + 10, restartButton.y, colors.black)

	// Credits
	var credits = "By Rob Loach"
	textWidth = getTextWidth(credits, 1, true)
	print(credits, screenWidth - textWidth / 2 - leftPadding / 2, screenHeight - margin * 2, colors.black, false, 1, true)

	if (isGameOver()) {
		drawGameOver()
	}
}

/**
 * Renders the Game Over message over the board.
 */
function drawGameOver() {
	var boxWidth = 104
	var boxHeight = 40
	var boxX = screenWidth / 2 - boxWidth / 2
	var boxY = screenHeight / 2 - boxHeight / 2
	rect(boxX, boxY, boxWidth, boxHeight, colors.white)
	rectb(boxX, boxY, boxWidth, boxHeight, colors.black)

	var title = "Game Over"
	var textWidth = getTextWidth(title, 2)
	print(title, screenWidth / 2 - textWidth / 2, boxY + 6, colors.black, false, 2)

	var subtitle = "Restart to play again"
	textWidth = getTextWidth(subtitle, 1, true)
	print(subtitle, screenWidth / 2 - textWidth / 2, boxY + boxHeight - 12, colors.black, false, 1, true)
}

/**
 * Calculate the current score of the game.
 */
function getScore() {
	var score = 0
	for (var y = 0; y < 4; y++) {
		for(var x = 0; x < 4; x++) {
			// Only cards of 3 and up are worth points.
			if (tiles[y][x] >= 3) {
				score += Math.pow(3, Math.log2(tiles[y][x] / 3) + 1)
			}
		}
	}
	return score
}

/**
 * Check if the score is now the highscore.
 */
function updateScore() {
	var score = getScore()
	if (score > highscore) {
		highscore = score
	}
}

function getMouseState() {
	var mouseCurrent = mouse()
	return {
		x: mouseCurrent[0],
		y: mouseCurrent[1],
		left: mouseCurrent[2],
		middle: mouseCurrent[3],
		right: mouseCurrent[4]
	}
}

/**
 * Check whether the given point is on the Restart button, with some padding for touch.
 */
function isInRestartButton(x, y) {
	var padding = 4
	return x >= restartButton.x - padding && x < restartButton.x + restartButton.width + padding &&
		y >= restartButton.y - padding && y < restartButton.y + restartButton.height + padding
}

/**
 * Process the user input.
 */
function updateInput() {
	// Mouse Swiping
	var mouseCurrent = getMouseState()

	// Dragging
	if (mouseOld.left) {
		if (!mouseCurrent.left) {
			// Let go, activate go!
			var xDiff = mouseOld.x - mouseCurrent.x;
			var yDiff = mouseOld.y - mouseCurrent.y;

			if (Math.max(Math.abs(xDiff), Math.abs(yDiff)) < swipeDistance) {
				// A tap, rather than a swipe. Restart if it hit the Restart button, or the game is over.
				if (isGameOver() || isInRestartButton(mouseCurrent.x, mouseCurrent.y)) {
					restartGame()
				}
			} else if ( Math.abs( xDiff ) > Math.abs( yDiff ) ) {
				if ( xDiff > 0 ) {
					moveLeft()
				} else {
					moveRight()
				}
			} else {
				if ( yDiff > 0 ) {
					moveUp()
				} else {
					moveDown()
				}
			}

			// Reset
			mouseOld.x = 0;
			mouseOld.y = 0;
			mouseOld.left = false
		}
	}
	else {
		if (mouseCurrent.left) {
			mouseOld.left = true
			mouseOld.x = mouseCurrent.x
			mouseOld.y = mouseCurrent.y
		}
	}

	// Mouse Reset
	if (mouseCurrent.right) {
		// Pressed reset button, active state.
		if (!mouseOld.right) {
			mouseOld.right = true
		}
	}
	else {
		// Let go of reset button.
		if (mouseOld.right) {
			restartGame()
			mouseOld.right = false
		}
	}

	// Gamepad
	if (btnp(controls.up))
		moveUp()
	if (btnp(controls.down))
		moveDown()
	if (btnp(controls.left))
		moveLeft()
	if (btnp(controls.right))
		moveRight()

	// Restart
	if (btnp(controls.a) || btnp(controls.b) || btnp(controls.x) || btnp(controls.y)) {
		restartGame()
	}
}

// Start a new game when the cart starts.
newGame()

// Load game state from pmem().
loadGame()

function TIC() {
	// Clear the screen.
	cls(colors.white)

	// Process user input.
	updateInput()

	// Update any score state.
	updateScore()

	// Render the game state.
	drawBoard()

	// Process the screen shake.
	if (shake > 0) {
		poke(0x3FF9, getRandomInt(-shakeSize, shakeSize + 1))
		poke(0x3FF9 + 1, getRandomInt(-shakeSize, shakeSize + 1))
		shake -= 1
		if (shake == 0) {
			memset(0x3FF9,0,2)
		}
	}
}
