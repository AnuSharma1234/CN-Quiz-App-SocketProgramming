const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { createQuiz, startQuiz, getQuizState, handlePlayerJoin, handlePlayerAnswer, moveToNextQuestion, endQuiz } = require('./tcpServer');
const Quiz = require('./models/Quiz');
const dotenv = require('dotenv')

const app = express();
app.use(cors());
app.use(express.json());

dotenv.config({
  path: '.env'
})

// Connect to MongoDB
mongoose.connect(process.env.MONGO_DB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// API Routes

// Create a new quiz and start TCP server
app.post('/api/quiz/create', async (req, res) => {
  try {
    const { title, questions } = req.body;
    
    // Save quiz to MongoDB
    const quiz = new Quiz({
      title,
      code: generateCode(),
      questions: questions.map(q => ({
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer
      }))
    });
    
    await quiz.save();
    console.log(`📝 Quiz created: ${quiz.code}`);
    
    // Start TCP server for this quiz
    const port = await createQuiz(quiz.code, quiz.questions);
    
    res.json({ code: quiz.code, port });
  } catch (error) {
    console.error('Error creating quiz:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get list of players in a quiz
app.get('/api/quiz/:code/players', async (req, res) => {
  try {
    const state = getQuizState(req.params.code);
    res.json({ players: state ? state.players : [] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start the quiz (send first question)
app.post('/api/quiz/:code/start', async (req, res) => {
  try {
    startQuiz(req.params.code);
    console.log(`🚀 Quiz ${req.params.code} started`);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get current leaderboard
app.get('/api/quiz/:code/leaderboard', async (req, res) => {
  try {
    const state = getQuizState(req.params.code);
    if (!state) {
      return res.status(404).json({ error: 'Quiz not found' });
    }
    
    const leaderboard = Object.entries(state.scores)
      .map(([player, score]) => ({ player, score }))
      .sort((a, b) => b.score - a.score);
    
    res.json({ 
      leaderboard,
      currentQuestion: state.currentQuestion
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Join a quiz (simulates TCP connection via HTTP bridge)
app.post('/api/quiz/join', async (req, res) => {
  try {
    const { code, playerName } = req.body;
    
    const state = getQuizState(code);
    if (!state) {
      return res.status(404).json({ error: 'Quiz not found' });
    }
    
    if (state.started) {
      return res.status(400).json({ error: 'Quiz already started' });
    }
    
    // Add player via TCP logic (simulated)
    handlePlayerJoin(code, playerName);
    
    console.log(`👤 Player ${playerName} joined ${code} via HTTP->TCP bridge`);
    res.json({ success: true, port: state.port });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get current question for a player
app.get('/api/quiz/:code/current', async (req, res) => {
  try {
    const { player } = req.query;
    const state = getQuizState(req.params.code);
    
    if (!state) {
      return res.status(404).json({ error: 'Quiz not found' });
    }
    
    if (state.ended) {
      return res.json({ ended: true });
    }
    
    if (state.started && state.currentQuestion < state.questions.length) {
      const q = state.questions[state.currentQuestion];
      res.json({
        question: {
          text: q.question,
          options: q.options,
          number: state.currentQuestion + 1,
          total: state.questions.length
        }
      });
    } else {
      res.json({ waiting: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Submit an answer
app.post('/api/quiz/answer', async (req, res) => {
  try {
    const { code, playerName, answer } = req.body;
    handlePlayerAnswer(code, playerName, answer);
    console.log(`✅ ${playerName} answered: ${answer}`);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Move to next question
app.post('/api/quiz/:code/next', async (req, res) => {
  try {
    moveToNextQuestion(req.params.code);
    console.log(`➡️  Quiz ${req.params.code} moved to next question`);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// End quiz
app.post('/api/quiz/:code/end', async (req, res) => {
  try {
    endQuiz(req.params.code);
    console.log(`🏁 Quiz ${req.params.code} ended`);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Helper: Generate 6-character quiz code
function generateCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`🚀 Express server running on http://localhost:${PORT}`);
  console.log(`📡 Ready to handle HTTP->TCP bridge connections`);
});