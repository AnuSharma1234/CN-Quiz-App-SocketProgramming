const net = require('net');

// Store active quiz sessions
const quizSessions = new Map();

/**
 * Creates a TCP server for a quiz session
 * Each quiz gets its own TCP server on a unique port
 * This demonstrates real TCP socket programming
 */
function createQuiz(code, questions) {
  return new Promise((resolve, reject) => {
    const port = 4000 + Math.floor(Math.random() * 1000);
    
    const server = net.createServer((socket) => {
      console.log(`🔌 TCP client connected to quiz ${code} from ${socket.remoteAddress}:${socket.remotePort}`);
      
      let playerName = null;
      let buffer = '';
      
      socket.on('data', (data) => {
        buffer += data.toString();
        console.log(`📥 TCP Data received: ${data.toString().trim()}`);
        
        // Process complete messages (delimited by newline)
        const messages = buffer.split('\n');
        buffer = messages.pop(); // Keep incomplete message in buffer
        
        messages.forEach(message => {
          if (!message.trim()) return;
          
          try {
            const parsed = JSON.parse(message);
            console.log(`📨 Parsed TCP message:`, parsed);
            
            if (parsed.type === 'JOIN') {
              // Player joining the quiz via TCP
              playerName = parsed.playerName;
              const session = quizSessions.get(code);
              
              if (session) {
                if (!session.players.includes(playerName)) {
                  session.players.push(playerName);
                  session.scores[playerName] = 0;
                }
                session.tcpClients.set(playerName, socket);
                
                console.log(`✅ TCP: ${playerName} joined quiz ${code}`);
                
                // Send acknowledgment via TCP
                const ackMessage = JSON.stringify({
                  type: 'JOINED',
                  message: 'Successfully joined the quiz via TCP'
                }) + '\n';
                socket.write(ackMessage);
                console.log(`📤 TCP: Sent JOIN acknowledgment to ${playerName}`);
              }
            } else if (parsed.type === 'ANSWER') {
              // Player submitting an answer via TCP
              const session = quizSessions.get(code);
              if (session && playerName) {
                const currentQ = session.questions[session.currentQuestion];
                const isCorrect = parsed.answer === currentQ.correctAnswer;
                
                if (isCorrect) {
                  session.scores[playerName] = (session.scores[playerName] || 0) + 10;
                  console.log(`✅ TCP: ${playerName} answered correctly! (+10 points)`);
                } else {
                  console.log(`❌ TCP: ${playerName} answered incorrectly`);
                }
                
                // Send feedback via TCP
                const feedbackMessage = JSON.stringify({
                  type: 'ANSWER_RESULT',
                  correct: isCorrect,
                  score: session.scores[playerName]
                }) + '\n';
                socket.write(feedbackMessage);
                console.log(`📤 TCP: Sent answer feedback to ${playerName}`);
              }
            }
          } catch (error) {
            console.error('❌ Error parsing TCP message:', error);
          }
        });
      });
      
      socket.on('end', () => {
        console.log(`🔌 TCP client ${playerName || 'unknown'} disconnected from quiz ${code}`);
      });
      
      socket.on('error', (err) => {
        console.error(`❌ TCP socket error for ${playerName || 'unknown'}:`, err.message);
      });
    });
    
    server.listen(port, () => {
      console.log(`🌐 TCP server for quiz ${code} listening on port ${port}`);
      
      // Initialize quiz session
      quizSessions.set(code, {
        server,
        port,
        code,
        questions,
        players: [],
        tcpClients: new Map(), // Real TCP clients
        scores: {},
        currentQuestion: 0,
        started: false,
        ended: false
      });
      
      resolve(port);
    });
    
    server.on('error', reject);
  });
}

/**
 * Handle player join via HTTP bridge (simulates TCP connection)
 * This is necessary because browsers can't create raw TCP sockets
 */
function handlePlayerJoin(code, playerName) {
  const session = quizSessions.get(code);
  if (!session) throw new Error('Quiz not found');
  
  if (!session.players.includes(playerName)) {
    session.players.push(playerName);
    session.scores[playerName] = 0;
    console.log(`✅ HTTP->TCP Bridge: ${playerName} added to quiz ${code}`);
  }
}

/**
 * Starts the quiz by broadcasting the first question
 */
function startQuiz(code) {
  const session = quizSessions.get(code);
  if (!session) throw new Error('Quiz not found');
  
  session.started = true;
  console.log(`🚀 Starting quiz ${code} with ${session.players.length} players`);
  broadcastQuestion(code);
}

/**
 * Broadcasts current question to all connected players via TCP
 */
function broadcastQuestion(code) {
  const session = quizSessions.get(code);
  if (!session) return;
  
  const question = session.questions[session.currentQuestion];
  const message = JSON.stringify({
    type: 'QUESTION',
    number: session.currentQuestion + 1,
    total: session.questions.length,
    question: question.question,
    options: question.options
  }) + '\n';
  
  console.log(`📢 Broadcasting question ${session.currentQuestion + 1} via TCP to ${session.tcpClients.size} TCP clients`);
  console.log(`   Question: "${question.question}"`);
  
  // Send to all connected TCP clients
  session.tcpClients.forEach((socket, playerName) => {
    try {
      socket.write(message);
      console.log(`  📤 TCP: Sent to ${playerName}`);
    } catch (error) {
      console.error(`  ❌ Error sending to ${playerName}:`, error.message);
    }
  });
}

/**
 * Broadcasts leaderboard to all connected players via TCP
 */
function broadcastLeaderboard(code) {
  const session = quizSessions.get(code);
  if (!session) return;
  
  const leaderboard = Object.entries(session.scores)
    .map(([player, score]) => ({ player, score }))
    .sort((a, b) => b.score - a.score);
  
  const message = JSON.stringify({
    type: 'LEADERBOARD',
    leaderboard
  }) + '\n';
  
  console.log(`🏆 Broadcasting leaderboard via TCP:`);
  leaderboard.forEach((entry, i) => {
    console.log(`   ${i + 1}. ${entry.player}: ${entry.score} pts`);
  });
  
  session.tcpClients.forEach((socket, playerName) => {
    try {
      socket.write(message);
      console.log(`  📤 TCP: Sent leaderboard to ${playerName}`);
    } catch (error) {
      console.error(`  ❌ Error sending leaderboard to ${playerName}:`, error.message);
    }
  });
}

/**
 * Handles a player's answer
 */
function handlePlayerAnswer(code, playerName, answer) {
  const session = quizSessions.get(code);
  if (!session) throw new Error('Quiz not found');
  
  const currentQ = session.questions[session.currentQuestion];
  const isCorrect = answer === currentQ.correctAnswer;
  
  if (isCorrect) {
    session.scores[playerName] = (session.scores[playerName] || 0) + 10;
    console.log(`✅ ${playerName} answered correctly! New score: ${session.scores[playerName]}`);
  } else {
    console.log(`❌ ${playerName} answered incorrectly. Score remains: ${session.scores[playerName]}`);
  }
}

/**
 * Moves to the next question
 */
function moveToNextQuestion(code) {
  const session = quizSessions.get(code);
  if (!session) throw new Error('Quiz not found');
  
  // Broadcast current leaderboard
  broadcastLeaderboard(code);
  
  session.currentQuestion++;
  console.log(`➡️  Moving to question ${session.currentQuestion + 1}/${session.questions.length}`);
  
  if (session.currentQuestion < session.questions.length) {
    // Broadcast next question after a short delay
    setTimeout(() => {
      broadcastQuestion(code);
    }, 2000);
  } else {
    console.log(`🏁 All questions completed for quiz ${code}`);
  }
}

/**
 * Ends the quiz and closes all TCP connections
 */
function endQuiz(code) {
  const session = quizSessions.get(code);
  if (!session) throw new Error('Quiz not found');
  
  session.ended = true;
  console.log(`🏁 Ending quiz ${code}`);
  
  // Broadcast final leaderboard
  broadcastLeaderboard(code);
  
  // Send end message to all TCP clients
  const message = JSON.stringify({
    type: 'QUIZ_END'
  }) + '\n';
  
  console.log(`📢 Sending QUIZ_END message to all TCP clients`);
  session.tcpClients.forEach((socket, playerName) => {
    try {
      socket.write(message);
      console.log(`  📤 TCP: Sent end message to ${playerName}`);
      socket.end();
    } catch (error) {
      console.error(`  ❌ Error closing connection for ${playerName}:`, error.message);
    }
  });
  
  // Close the TCP server
  session.server.close(() => {
    console.log(`🔒 TCP server for quiz ${code} closed`);
  });
  
  // Clean up session after delay
  setTimeout(() => {
    quizSessions.delete(code);
    console.log(`🗑️  Quiz session ${code} cleaned up`);
  }, 5000);
}

/**
 * Gets the current state of a quiz
 */
function getQuizState(code) {
  return quizSessions.get(code);
}

module.exports = {
  createQuiz,
  startQuiz,
  getQuizState,
  handlePlayerJoin,
  handlePlayerAnswer,
  moveToNextQuestion,
  endQuiz
};