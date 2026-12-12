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
const oppositeWall = [wall.bottom, wall.right, wall.left, wall.top]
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
const card = {
	width: 27,
	height: 30,
	margin: 4,
	top: 2
}
const boardWidth = card.width * 4 + 5 * card.margin
const boardLeft = screenWidth / 2 - boardWidth / 2
const animationFrames = 8
var animation = null
var queuedMove = null
const popFrames = 6
var pop = null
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
	animation = null
	queuedMove = null
	pop = null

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
 * Add the next card along the given wall, in one of the given lines that moved. Returns the line it was added to.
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
	return line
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

	// Next value, and the cards left in the deck
	var nextval = pmem(254)
	if (nextval > 0) {
		next = nextval - 1
		deck = []
		for (var i = 0; i < pmem(253); i++) {
			deck.push(pmem(16 + i))
		}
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
	pmem(253, deck.length)
	for (var i = 0; i < deck.length; i++) {
		pmem(16 + i, deck[i])
	}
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
	var incoming = tiles[nextY][nextX]

	// If there is nothing there, just move the tile.
	if (current == 0) {
		tiles[currentY][currentX] = incoming
		tiles[nextY][nextX] = 0
		return incoming != 0
	}

	// If there is something there and we can merge it, merge it.
	if (canMerge(current, incoming)) {
		tiles[currentY][currentX] = current + incoming
		tiles[nextY][nextX] = 0
		return true
	}

	return false
}

/**
 * Get the board position of the given step along the given line, counting from the wall the tiles are pushed towards.
 */
function getCell(towards, line, step) {
	switch (towards) {
		case wall.top:
			return {x: line, y: step}
		case wall.bottom:
			return {x: line, y: 3 - step}
		case wall.left:
			return {x: step, y: line}
		case wall.right:
			return {x: 3 - step, y: line}
	}
}

/**
 * Push all tiles one step towards the given wall, adding the next card on the opposite wall.
 */
function move(towards) {
	// Wait for the current slide to finish, so it doesn't snap into place.
	if (animation) {
		queuedMove = towards
		return
	}

	var before = tiles.map(function(row) { return row.slice() })
	var slides = []
	var merges = []
	var moved = []
	for (var line = 0; line < 4; line++) {
		for (var step = 0; step < 3; step++) {
			var current = getCell(towards, line, step)
			var incoming = getCell(towards, line, step + 1)
			var val = tiles[incoming.y][incoming.x]
			var target = tiles[current.y][current.x]
			if (swap(current.x, current.y, incoming.x, incoming.y)) {
				slides.push({val: val, from: incoming, to: current})
				if (target > 0) {
					merges.push(current)
				}
				if (moved.indexOf(line) < 0) {
					moved.push(line)
				}
			}
		}
	}
	if (moved.length > 0) {
		// The next card slides in from beyond the opposite wall.
		var spawnLine = addRandomTileAt(oppositeWall[towards], moved)
		var spawn = getCell(towards, spawnLine, 3)
		slides.push({val: tiles[spawn.y][spawn.x], from: getCell(towards, spawnLine, 4), to: spawn})
		animation = {frame: 0, before: before, slides: slides, merges: merges}
		pop = null
		return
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
 * Get the card and border colors for the given card value.
 */
function getCardColors(val) {
	switch (val) {
		case 0:
			return {card: colors.zero, border: colors.zero}
		case 1:
			return {card: colors.one, border: colors.oneborder}
		case 2:
			return {card: colors.two, border: colors.twoborder}
	}
	return {card: colors.white, border: colors.threeborder}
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
 * Renders a card at the given board position. Fractional positions are used while sliding, and grow enlarges it.
 */
function drawCardAt(x, y, val, grow) {
	grow = grow || 0
	var left = Math.round(boardLeft + x * (card.width + card.margin))
	var top = Math.round(card.top + y * (card.height + card.margin))
	var cardColors = getCardColors(val)
	rect(left - grow, top - grow, card.width + grow * 2, card.height + grow * 2, cardColors.card)
	if (val > 0) {
		var num = val.toString()
		var numWidth = getTextWidth(num)
		var textColor = colors.black
		if (val == 1 || val == 2) {
			textColor = colors.white
		}
		print(num, left + card.width / 2 - numWidth / 2, top + card.height / 2 - 3, textColor, false, 1)

		// Border
		line(left - grow, top + card.height - 1 + grow, left + card.width - 1 + grow, top + card.height - 1 + grow, cardColors.border)
	}
}

/**
 * Renders the cards, sliding the ones that just moved.
 */
function drawCards() {
	// Keep cards sliding in from beyond the wall within the board.
	clip(boardLeft - card.margin, 0, boardWidth, screenHeight)

	if (!animation) {
		for (var y = 0; y < 4; y++) {
			for (var x = 0; x < 4; x++) {
				drawCardAt(x, y, tiles[y][x])
			}
		}

		// Pop the cards that just merged, shrinking back to size.
		if (pop) {
			var grow = Math.round(2 * (1 - pop.frame / popFrames))
			pop.cells.forEach(function(cell) {
				drawCardAt(cell.x, cell.y, tiles[cell.y][cell.x], grow)
			})
		}
		clip()
		return
	}

	// Draw the empty slots, then the cards that stayed still, then the sliding cards over them.
	var sliding = {}
	animation.slides.forEach(function(slide) {
		sliding[slide.from.x + "," + slide.from.y] = true
	})
	for (var y = 0; y < 4; y++) {
		for (var x = 0; x < 4; x++) {
			drawCardAt(x, y, 0)
			if (!sliding[x + "," + y] && animation.before[y][x] > 0) {
				drawCardAt(x, y, animation.before[y][x])
			}
		}
	}

	// Ease out, so the cards slow down as they land.
	var progress = (animation.frame + 1) / animationFrames
	progress = 1 - (1 - progress) * (1 - progress)
	animation.slides.forEach(function(slide) {
		var x = slide.from.x + (slide.to.x - slide.from.x) * progress
		var y = slide.from.y + (slide.to.y - slide.from.y) * progress
		drawCardAt(x, y, slide.val)
	})
	clip()
}

/**
 * Renders the game screen.
 */
function drawBoard() {
	// Board Background
	var width = card.width
	var height = card.height
	var margin = card.margin
	var leftPadding = boardLeft
	rect(leftPadding - margin, 0, boardWidth, screenHeight, colors.background)

	// Each card
	drawCards()

	// Score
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
	var nextColors = getCardColors(next)
	var inWidth = width / 2 + margin * 2 - 4
	rect(leftColumnWidth / 2 - inWidth / 2, margin * 12 + 8 + 2, inWidth, height / 2 + margin * 2 - 4, nextColors.card)
	var nextlineX = leftColumnWidth / 2 - inWidth / 2
	var nextlineY = margin * 12 + 8 + 2 + height / 2 + margin * 2 - 5
	line(nextlineX, nextlineY, nextlineX + inWidth - 1, nextlineY, nextColors.border)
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

	// Wait for the last card to slide in before calling it.
	if (!animation && isGameOver()) {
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
		pmem(255, highscore)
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
				if ((!animation && isGameOver()) || isInRestartButton(mouseCurrent.x, mouseCurrent.y)) {
					restartGame()
				}
			} else if ( Math.abs( xDiff ) > Math.abs( yDiff ) ) {
				if ( xDiff > 0 ) {
					move(wall.left)
				} else {
					move(wall.right)
				}
			} else {
				if ( yDiff > 0 ) {
					move(wall.top)
				} else {
					move(wall.bottom)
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
		move(wall.top)
	if (btnp(controls.down))
		move(wall.bottom)
	if (btnp(controls.left))
		move(wall.left)
	if (btnp(controls.right))
		move(wall.right)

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

	// Step the merge pop.
	if (pop) {
		pop.frame += 1
		if (pop.frame >= popFrames) {
			pop = null
		}
	}

	// Step the card slide animation, then pop any merges and play a move made while sliding.
	if (animation) {
		animation.frame += 1
		if (animation.frame >= animationFrames) {
			if (animation.merges.length > 0) {
				pop = {frame: 0, cells: animation.merges}
			}
			animation = null
			if (queuedMove !== null) {
				var towards = queuedMove
				queuedMove = null
				move(towards)
			}
		}
	}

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
