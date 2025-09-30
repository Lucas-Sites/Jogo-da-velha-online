let ws;
const board = document.getElementById('board');
const cells = document.querySelectorAll('.cell');
const status = document.getElementById('status');
const leaveBtn = document.getElementById('leaveBtn');
const rematchBtn = document.getElementById('rematchBtn');
const rematchStatus = document.getElementById('rematchStatus');
const roomTitle = document.getElementById('roomTitle');
const playerSymbolDiv = document.getElementById('playerSymbol');

let gameBoard = ['', '', '', '', '', '', '', '', ''];
let mySymbol = null;
let currentTurn = 'X';
let gameActive = false;
let gameOver = false;

const roomId = localStorage.getItem('roomId');
const roomName = localStorage.getItem('roomName');

if (!roomId) {
    window.location.href = 'multiplayer.html';
}

roomTitle.textContent = `Sala: ${roomName}`;

const winPatterns = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
];

function connectWebSocket() {
    ws = new WebSocket('wss://jogo-da-velha-online-7eoh.onrender.com');

    ws.onopen = () => {
        console.log('Conectado ao jogo');
        ws.send(JSON.stringify({
            type: 'reconnect',
            roomId: roomId
        }));
    };

    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        console.log('Mensagem recebida:', data);

        if (data.type === 'gameStart') {
            mySymbol = data.symbol;
            currentTurn = 'X';
            gameActive = true;
            gameOver = false;
            playerSymbolDiv.textContent = `Você é: ${mySymbol}`;
            updateStatus();
            resetBoard();
        } else if (data.type === 'move') {
            makeMove(data.index, data.symbol);
            currentTurn = data.nextTurn;
            updateStatus();
        } else if (data.type === 'gameOver') {
            gameActive = false;
            gameOver = true;
            displayGameResult(data.result, data.winner);
        } else if (data.type === 'playerLeft') {
            gameActive = false;
            status.textContent = 'Oponente saiu da sala';
            rematchBtn.style.display = 'none';
        } else if (data.type === 'waitingPlayer') {
            status.textContent = 'Aguardando oponente...';
            gameActive = false;
        } else if (data.type === 'opponentRematch') {
            rematchStatus.textContent = 'Oponente quer repetir! Clique em Repetir para aceitar.';
        } else if (data.type === 'bothRematch') {
            rematchStatus.textContent = '';
            rematchBtn.style.display = 'none';
        }
    };

    ws.onerror = (error) => {
        console.error('Erro WebSocket:', error);
        status.textContent = 'Erro de conexão';
    };

    ws.onclose = () => {
        console.log('Desconectado');
        if (!gameOver) {
            status.textContent = 'Desconectado do servidor';
        }
    };
}

cells.forEach(cell => {
    cell.addEventListener('click', handleCellClick);
});

function handleCellClick(e) {
    const index = e.target.dataset.index;

    if (!gameActive || gameBoard[index] !== '' || currentTurn !== mySymbol) {
        return;
    }

    ws.send(JSON.stringify({
        type: 'move',
        roomId: roomId,
        index: parseInt(index),
        symbol: mySymbol
    }));
}

function makeMove(index, symbol) {
    gameBoard[index] = symbol;
    cells[index].textContent = symbol;
    cells[index].classList.add(symbol.toLowerCase());
    cells[index].disabled = true;
}

function updateStatus() {
    if (!gameActive) return;

    if (currentTurn === mySymbol) {
        status.textContent = `Sua vez! (${mySymbol})`;
    } else {
        status.textContent = `Aguardando oponente... (${currentTurn})`;
    }
}

function displayGameResult(result, winner) {
    rematchBtn.style.display = 'inline-block';
    
    if (result === 'draw') {
        status.textContent = '🤝 Empate!';
    } else if (winner === mySymbol) {
        status.textContent = '🎉 Você venceu!';
    } else {
        status.textContent = '😔 Você perdeu!';
    }
}

function resetBoard() {
    gameBoard = ['', '', '', '', '', '', '', '', ''];
    cells.forEach(cell => {
        cell.textContent = '';
        cell.disabled = false;
        cell.classList.remove('x', 'o');
    });
    rematchBtn.style.display = 'none';
    rematchStatus.textContent = '';
}

leaveBtn.addEventListener('click', () => {
    ws.send(JSON.stringify({
        type: 'leaveRoom',
        roomId: roomId
    }));
    localStorage.removeItem('roomId');
    localStorage.removeItem('roomName');
    window.location.href = 'multiplayer.html';
});

rematchBtn.addEventListener('click', () => {
    ws.send(JSON.stringify({
        type: 'rematch',
        roomId: roomId
    }));
    rematchStatus.textContent = 'Aguardando oponente aceitar...';
});

connectWebSocket();
