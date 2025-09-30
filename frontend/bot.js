const board = document.getElementById('board');
const cells = document.querySelectorAll('.cell');
const status = document.getElementById('status');
const restartBtn = document.getElementById('restartBtn');

let gameBoard = ['', '', '', '', '', '', '', '', ''];
let currentPlayer = 'X';
let gameActive = true;
const playerSymbol = 'X';
const botSymbol = 'O';

const winPatterns = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
];

cells.forEach(cell => {
    cell.addEventListener('click', handleCellClick);
});

restartBtn.addEventListener('click', restartGame);

function handleCellClick(e) {
    const index = e.target.dataset.index;

    if (gameBoard[index] !== '' || !gameActive || currentPlayer !== playerSymbol) {
        return;
    }

    makeMove(index, playerSymbol);

    if (gameActive) {
        setTimeout(botMove, 500);
    }
}

function makeMove(index, player) {
    gameBoard[index] = player;
    cells[index].textContent = player;
    cells[index].classList.add(player.toLowerCase());
    cells[index].disabled = true;

    checkResult();
}

function botMove() {
    if (!gameActive) return;

    const move = getBestMove();
    makeMove(move, botSymbol);
}

function getBestMove() {
    let bestScore = -Infinity;
    let bestMove = 0;

    for (let i = 0; i < 9; i++) {
        if (gameBoard[i] === '') {
            gameBoard[i] = botSymbol;
            let score = minimax(gameBoard, 0, false);
            gameBoard[i] = '';

            if (score > bestScore) {
                bestScore = score;
                bestMove = i;
            }
        }
    }

    return bestMove;
}

function minimax(board, depth, isMaximizing) {
    const result = checkWinner();
    
    if (result === botSymbol) return 10 - depth;
    if (result === playerSymbol) return depth - 10;
    if (board.every(cell => cell !== '')) return 0;

    if (isMaximizing) {
        let bestScore = -Infinity;
        for (let i = 0; i < 9; i++) {
            if (board[i] === '') {
                board[i] = botSymbol;
                let score = minimax(board, depth + 1, false);
                board[i] = '';
                bestScore = Math.max(score, bestScore);
            }
        }
        return bestScore;
    } else {
        let bestScore = Infinity;
        for (let i = 0; i < 9; i++) {
            if (board[i] === '') {
                board[i] = playerSymbol;
                let score = minimax(board, depth + 1, true);
                board[i] = '';
                bestScore = Math.min(score, bestScore);
            }
        }
        return bestScore;
    }
}

function checkWinner() {
    for (let pattern of winPatterns) {
        const [a, b, c] = pattern;
        if (gameBoard[a] && gameBoard[a] === gameBoard[b] && gameBoard[a] === gameBoard[c]) {
            return gameBoard[a];
        }
    }
    return null;
}

function checkResult() {
    const winner = checkWinner();

    if (winner) {
        gameActive = false;
        if (winner === playerSymbol) {
            status.textContent = '🎉 Você venceu!';
        } else {
            status.textContent = '😔 Bot venceu!';
        }
        return;
    }

    if (gameBoard.every(cell => cell !== '')) {
        gameActive = false;
        status.textContent = '🤝 Empate!';
        return;
    }

    currentPlayer = currentPlayer === playerSymbol ? botSymbol : playerSymbol;
    status.textContent = currentPlayer === playerSymbol ? 'Sua vez! (X)' : 'Vez do Bot... (O)';
}

function restartGame() {
    gameBoard = ['', '', '', '', '', '', '', '', ''];
    gameActive = true;
    currentPlayer = playerSymbol;
    status.textContent = 'Sua vez! (X)';

    cells.forEach(cell => {
        cell.textContent = '';
        cell.disabled = false;
        cell.classList.remove('x', 'o');
    });
}
