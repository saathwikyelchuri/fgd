import React, { useState, useEffect } from 'react';
import '../styles/Chat.css';

const Chat = () => {
  const [userId, setUserId] = useState('');
  const [inputUserId, setInputUserId] = useState('');
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (userId) {
      setLoading(true);
      fetch(`http://localhost:5000/orders/${userId}`)
        .then(res => {
          if (!res.ok) throw new Error('Failed to fetch orders');
          return res.json();
        })
        .then(data => {
          console.log("Fetched orders data:", data); // Debug log
          setOrders(data);
          if (data.length === 0) {
            setMessages([{ from: 'bot', text: 'No recent orders found.' }]);
          }
        })
        .catch(err => {
          console.error('Failed to fetch orders:', err);
          setMessages([{ from: 'bot', text: 'Error fetching your orders.' }]);
        })
        .finally(() => setLoading(false));
    }
  }, [userId]);

  const handleUserIdSubmit = () => {
    if (inputUserId.trim()) {
      const parsedUserId = parseInt(inputUserId.trim());
      if (isNaN(parsedUserId)) {
        setMessages([{ from: 'bot', text: 'Please enter a valid numeric User ID.' }]);
        return;
      }
      setUserId(parsedUserId);
      setMessages([]);
      setOrders([]);
      setSelectedOrder(null);
    }
  };

  const handleSelectOrder = (order) => {
    setSelectedOrder(order);
    setMessages([
      { from: 'user', text: `I want to talk about my order: ${order.productName}` },
      { from: 'bot', text: `Sure! Your ${order.productName} (Order ID: ${order.order_id}, Status: ${order.order_status}) is ready.` }
    ]);
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = { from: 'user', text: input.trim() };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('http://localhost:5000/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          query: input.trim(),
          order: selectedOrder
        })
      });

      if (!res.ok) throw new Error('Failed to get response');
      const data = await res.json();
      const botMessage = {
        from: 'bot',
        text: `${data.reply} (Intent: ${data.intent.primary}/${data.intent.sub}, Urgency: ${data.urgency}, Sentiment: ${data.sentiment}, Frustration: ${data.frustration})`,
        caseId: data.caseId
      };
      setMessages(prev => [...prev, botMessage]);
    } catch (err) {
      console.error('Failed to send message:', err);
      setMessages(prev => [...prev, { from: 'bot', text: 'Error contacting assistant.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chat-container">
      {!userId ? (
        <div className="user-id-input">
          <h2>Enter User ID</h2>
          <input
            type="text"
            value={inputUserId}
            onChange={(e) => setInputUserId(e.target.value)}
            placeholder="Enter your User ID"
          />
          <button onClick={handleUserIdSubmit} disabled={!inputUserId.trim()}>
            Submit
          </button>
        </div>
      ) : !selectedOrder ? (
        <div className="order-selection">
          <h3>Select an Order</h3>
          {loading ? (
            <p>Loading orders...</p>
          ) : orders.length === 0 ? (
            <p>No orders found for this user.</p>
          ) : (
            orders.map((order, idx) => (
              <button
                key={idx}
                className="order-button"
                onClick={() => handleSelectOrder(order)}
              >
                🛒 {order.productName} (Order ID: {order.order_id}, Status: {order.order_status})
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="chat-ui">
          <div className="messages">
            {messages.map((msg, idx) => (
              <div key={idx} className={`message ${msg.from}`}>
                {msg.text}
                {msg.caseId && <div className="case-info">Case ID: {msg.caseId}</div>}
              </div>
            ))}
            {loading && <div className="message bot">Typing...</div>}
          </div>
          <div className="input-area">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask about your order..."
              disabled={loading}
            />
            <button onClick={handleSend} disabled={loading || !input.trim()}>
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Chat;