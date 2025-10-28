import React, { useState, useEffect, useRef } from 'react';
import { Users, Trophy, Play, LogIn } from 'lucide-react';

// Main App Component
export default function App() {
  const [view, setView] = useState('home');
  const [quizCode, setQuizCode] = useState('');
  const [playerName, setPlayerName] = useState('');

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8">
        <header className="text-center mb-12">
          <h1 className="text-4xl font-bold text-indigo-900 mb-2">TCP Quiz App</h1>
          <p className="text-gray-600">Real-time quiz over TCP sockets</p>
        </header>

        {view === 'home' && (
          <HomeView 
            onHost={() => setView('host')} 
            onJoin={() => setView('join')} 
          />
        )}
        {view === 'host' && <HostQuiz onBack={() => setView('home')} />}
        {view === 'join' && (
          <JoinQuiz 
            onBack={() => setView('home')}
            quizCode={quizCode}
            setQuizCode={setQuizCode}
            playerName={playerName}
            setPlayerName={setPlayerName}
            onJoined={() => setView('quiz')}
          />
        )}
        {view === 'quiz' && (
          <QuizView 
            playerName={playerName}
            quizCode={quizCode}
            onEnd={() => setView('home')}
          />
        )}
      </div>
    </div>
  );
}

// Home View
function HomeView({ onHost, onJoin }) {
  return (
    <div className="max-w-md mx-auto">
      <div className="bg-white rounded-lg shadow-lg p-8 space-y-4">
        <button
          onClick={onHost}
          className="w-full bg-indigo-600 text-white py-4 rounded-lg font-semibold hover:bg-indigo-700 transition flex items-center justify-center gap-2"
        >
          <Play size={20} />
          Host a Quiz
        </button>
        <button
          onClick={onJoin}
          className="w-full bg-green-600 text-white py-4 rounded-lg font-semibold hover:bg-green-700 transition flex items-center justify-center gap-2"
        >
          <LogIn size={20} />
          Join a Quiz
        </button>
      </div>
    </div>
  );
}

// Host Quiz Component
function HostQuiz({ onBack }) {
  const [quizTitle, setQuizTitle] = useState('');
  const [questions, setQuestions] = useState([
    { question: '', options: ['', '', '', ''], correctAnswer: 0 }
  ]);
  const [loading, setLoading] = useState(false);
  const [quizCode, setQuizCode] = useState('');
  const [tcpPort, setTcpPort] = useState('');
  const [players, setPlayers] = useState([]);
  const [quizStarted, setQuizStarted] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [leaderboard, setLeaderboard] = useState([]);
  const pollInterval = useRef(null);

  const addQuestion = () => {
    setQuestions([...questions, { question: '', options: ['', '', '', ''], correctAnswer: 0 }]);
  };

  const updateQuestion = (index, field, value) => {
    const updated = [...questions];
    updated[index][field] = value;
    setQuestions(updated);
  };

  const updateOption = (qIndex, oIndex, value) => {
    const updated = [...questions];
    updated[qIndex].options[oIndex] = value;
    setQuestions(updated);
  };

  const createQuiz = async () => {
    if (!quizTitle || questions.some(q => !q.question || q.options.some(o => !o))) {
      alert('Please fill all fields');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('http://localhost:3001/api/quiz/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: quizTitle, questions })
      });
      const data = await response.json();
      setQuizCode(data.code);
      setTcpPort(data.port);
      
      // Start polling for players
      pollInterval.current = setInterval(async () => {
        const playersRes = await fetch(`http://localhost:3001/api/quiz/${data.code}/players`);
        const playersData = await playersRes.json();
        setPlayers(playersData.players || []);
      }, 1000);
    } catch (error) {
      alert('Error creating quiz: ' + error.message);
    }
    setLoading(false);
  };

  const startQuiz = async () => {
    try {
      await fetch(`http://localhost:3001/api/quiz/${quizCode}/start`, { method: 'POST' });
      setQuizStarted(true);
      clearInterval(pollInterval.current);
      
      // Poll for leaderboard updates
      pollInterval.current = setInterval(async () => {
        const lbRes = await fetch(`http://localhost:3001/api/quiz/${quizCode}/leaderboard`);
        const lbData = await lbRes.json();
        setLeaderboard(lbData.leaderboard || []);
        setCurrentQuestion(lbData.currentQuestion || 0);
      }, 1000);
    } catch (error) {
      alert('Error starting quiz');
    }
  };

  const nextQuestion = async () => {
    try {
      await fetch(`http://localhost:3001/api/quiz/${quizCode}/next`, { method: 'POST' });
    } catch (error) {
      alert('Error moving to next question');
    }
  };

  const endQuiz = async () => {
    try {
      await fetch(`http://localhost:3001/api/quiz/${quizCode}/end`, { method: 'POST' });
      clearInterval(pollInterval.current);
      setTimeout(() => onBack(), 5000);
    } catch (error) {
      alert('Error ending quiz');
    }
  };

  useEffect(() => {
    return () => clearInterval(pollInterval.current);
  }, []);

  if (quizCode && !quizStarted) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h2 className="text-2xl font-bold text-indigo-900 mb-4">Quiz Created!</h2>
          <div className="bg-indigo-50 p-6 rounded-lg mb-6">
            <p className="text-gray-700 mb-2">Quiz Code:</p>
            <p className="text-4xl font-bold text-indigo-600">{quizCode}</p>
            <p className="text-sm text-gray-600 mt-2">TCP Port: {tcpPort}</p>
          </div>
          
          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Users size={20} />
              Players ({players.length})
            </h3>
            <div className="space-y-2">
              {players.map((player, i) => (
                <div key={i} className="bg-gray-50 p-3 rounded">{player}</div>
              ))}
            </div>
          </div>

          <button
            onClick={startQuiz}
            disabled={players.length === 0}
            className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition disabled:bg-gray-400"
          >
            Start Quiz
          </button>
        </div>
      </div>
    );
  }

  if (quizStarted) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h2 className="text-2xl font-bold text-indigo-900 mb-4">
            Question {currentQuestion + 1} of {questions.length}
          </h2>
          
          <div className="bg-indigo-50 p-4 rounded-lg mb-6">
            <p className="text-lg font-semibold">{questions[currentQuestion]?.question}</p>
          </div>

          <Leaderboard data={leaderboard} />

          <div className="mt-6 flex gap-4">
            {currentQuestion < questions.length - 1 ? (
              <button
                onClick={nextQuestion}
                className="flex-1 bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 transition"
              >
                Next Question
              </button>
            ) : (
              <button
                onClick={endQuiz}
                className="flex-1 bg-red-600 text-white py-3 rounded-lg font-semibold hover:bg-red-700 transition"
              >
                End Quiz
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <button onClick={onBack} className="mb-4 text-indigo-600 hover:underline">
        ← Back
      </button>
      
      <div className="bg-white rounded-lg shadow-lg p-8">
        <h2 className="text-2xl font-bold text-indigo-900 mb-6">Create Quiz</h2>
        
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Quiz Title
          </label>
          <input
            type="text"
            value={quizTitle}
            onChange={(e) => setQuizTitle(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            placeholder="Enter quiz title"
          />
        </div>

        {questions.map((q, qIndex) => (
          <div key={qIndex} className="mb-6 p-4 bg-gray-50 rounded-lg">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Question {qIndex + 1}
            </label>
            <input
              type="text"
              value={q.question}
              onChange={(e) => updateQuestion(qIndex, 'question', e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-3"
              placeholder="Enter question"
            />
            
            {q.options.map((option, oIndex) => (
              <div key={oIndex} className="flex items-center gap-2 mb-2">
                <input
                  type="radio"
                  name={`correct-${qIndex}`}
                  checked={q.correctAnswer === oIndex}
                  onChange={() => updateQuestion(qIndex, 'correctAnswer', oIndex)}
                  className="w-4 h-4"
                />
                <input
                  type="text"
                  value={option}
                  onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg"
                  placeholder={`Option ${oIndex + 1}`}
                />
              </div>
            ))}
          </div>
        ))}

        <button
          onClick={addQuestion}
          className="w-full bg-gray-200 text-gray-700 py-2 rounded-lg font-semibold hover:bg-gray-300 transition mb-4"
        >
          + Add Question
        </button>

        <button
          onClick={createQuiz}
          disabled={loading}
          className="w-full bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 transition disabled:bg-gray-400"
        >
          {loading ? 'Creating...' : 'Create Quiz'}
        </button>
      </div>
    </div>
  );
}

// Join Quiz Component
function JoinQuiz({ onBack, quizCode, setQuizCode, playerName, setPlayerName, onJoined }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const joinQuiz = async () => {
    if (!quizCode || !playerName) {
      setError('Please enter quiz code and your name');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const response = await fetch('http://localhost:3001/api/quiz/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: quizCode.toUpperCase(), playerName })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        console.log('✅ Successfully joined quiz:', data);
        onJoined();
      } else {
        setError(data.error || 'Failed to join quiz');
      }
    } catch (error) {
      console.error('Join error:', error);
      setError('Cannot connect to server. Make sure the backend is running.');
    }
    setLoading(false);
  };

  return (
    <div className="max-w-md mx-auto">
      <button onClick={onBack} className="mb-4 text-indigo-600 hover:underline">
        ← Back
      </button>
      
      <div className="bg-white rounded-lg shadow-lg p-8">
        <h2 className="text-2xl font-bold text-indigo-900 mb-6">Join Quiz</h2>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Your Name
            </label>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              placeholder="Enter your name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Quiz Code
            </label>
            <input
              type="text"
              value={quizCode}
              onChange={(e) => setQuizCode(e.target.value.toUpperCase())}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              placeholder="Enter quiz code"
              maxLength={6}
            />
          </div>

          <button
            onClick={joinQuiz}
            disabled={loading}
            className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition disabled:bg-gray-400"
          >
            {loading ? 'Joining...' : 'Join Quiz'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Quiz View Component (for players)
function QuizView({ playerName, quizCode, onEnd }) {
  const [question, setQuestion] = useState(null);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [quizEnded, setQuizEnded] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const pollInterval = useRef(null);

  useEffect(() => {
    pollInterval.current = setInterval(async () => {
      try {
        const qRes = await fetch(`http://localhost:3001/api/quiz/${quizCode}/current?player=${playerName}`);
        const qData = await qRes.json();
        
        if (qData.ended) {
          setQuizEnded(true);
          clearInterval(pollInterval.current);
          return;
        }
        
        if (qData.question && JSON.stringify(qData.question) !== JSON.stringify(question)) {
          setQuestion(qData.question);
          setSelectedAnswer(null);
          setSubmitted(false);
        }
        
        const lbRes = await fetch(`http://localhost:3001/api/quiz/${quizCode}/leaderboard`);
        const lbData = await lbRes.json();
        setLeaderboard(lbData.leaderboard || []);
      } catch (error) {
        console.error('Error polling quiz state:', error);
      }
    }, 1000);

    return () => clearInterval(pollInterval.current);
  }, [quizCode, playerName, question]);

  const submitAnswer = async () => {
    if (selectedAnswer === null) return;

    try {
      await fetch('http://localhost:3001/api/quiz/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: quizCode, playerName, answer: selectedAnswer })
      });
      setSubmitted(true);
    } catch (error) {
      alert('Error submitting answer');
    }
  };

  if (quizEnded) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h2 className="text-2xl font-bold text-indigo-900 mb-6 text-center">
            Quiz Ended!
          </h2>
          <Leaderboard data={leaderboard} final />
          <button
            onClick={onEnd}
            className="w-full mt-6 bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 transition"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-lg shadow-lg p-8 text-center">
          <h2 className="text-2xl font-bold text-indigo-900 mb-4">Waiting for quiz to start...</h2>
          <p className="text-gray-600">Code: {quizCode}</p>
          <p className="text-gray-600">Player: {playerName}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white rounded-lg shadow-lg p-8">
        <h2 className="text-xl font-bold text-indigo-900 mb-6">{question.text}</h2>
        
        <div className="space-y-3 mb-6">
          {question.options.map((option, index) => (
            <button
              key={index}
              onClick={() => !submitted && setSelectedAnswer(index)}
              disabled={submitted}
              className={`w-full p-4 rounded-lg border-2 text-left transition ${
                selectedAnswer === index
                  ? 'border-indigo-600 bg-indigo-50'
                  : 'border-gray-200 hover:border-indigo-300'
              } ${submitted ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {option}
            </button>
          ))}
        </div>

        <button
          onClick={submitAnswer}
          disabled={selectedAnswer === null || submitted}
          className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition disabled:bg-gray-400"
        >
          {submitted ? 'Answer Submitted' : 'Submit Answer'}
        </button>

        {leaderboard.length > 0 && (
          <div className="mt-6">
            <Leaderboard data={leaderboard} />
          </div>
        )}
      </div>
    </div>
  );
}

// Leaderboard Component
function Leaderboard({ data, final = false }) {
  return (
    <div className="bg-gray-50 rounded-lg p-6">
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <Trophy size={20} className="text-yellow-500" />
        {final ? 'Final Leaderboard' : 'Current Standings'}
      </h3>
      <div className="space-y-2">
        {data.map((entry, index) => (
          <div
            key={index}
            className={`flex justify-between items-center p-3 rounded ${
              index === 0 ? 'bg-yellow-100' : 'bg-white'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="font-bold text-gray-500">#{index + 1}</span>
              <span className="font-medium">{entry.player}</span>
            </div>
            <span className="font-bold text-indigo-600">{entry.score} pts</span>
          </div>
        ))}
      </div>
    </div>
  );
}