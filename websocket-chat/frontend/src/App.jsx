
import { useEffect, useRef, useState } from "react";

import { connectWS } from "./ws";

import NamePopup from "./components/NamePopup";
import ChatHeader from "./components/ChatHeader";
import MessageList from "./components/MessageList";
import MessageInput from "./components/MessageInput";

export default function App() {

    const timer = useRef(null);
    const socket = useRef(null);

    const [userName, setUserName] = useState("");
    const [showNamePopup, setShowNamePopup] = useState(true);
    const [inputName, setInputName] = useState("");

    const [typers, setTypers] = useState([]);
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState("");

    // SOCKET CONNECTION
    useEffect(() => {

        socket.current = connectWS();

        // Socket connected
        socket.current.on("connect", () => {
            console.log("Connected:", socket.current.id);
        });

        // Previous messages from MongoDB
        socket.current.on("chatHistory", (messages) => {
            setMessages(messages);
        });

        // New messages
        socket.current.on("chatMessage", (msg) => {
            setMessages((prev) => [...prev, msg]);
        });

        // User joined
        socket.current.on("roomNotice", (userName) => {
            console.log(`${userName} joined to group!`);
        });

        // Typing event
        socket.current.on("typing", (userName) => {
            setTypers((prev) => {
                if (!prev.includes(userName)) {
                    return [...prev, userName];
                }

                return prev;
            });
        });

        // Stop typing event
        socket.current.on("stopTyping", (userName) => {
            setTypers((prev) =>
                prev.filter((typer) => typer !== userName)
            );
        });

        socket.current.on("messageError", (error) => {
            console.error(error);
        });

        // Cleanup
        return () => {
            clearTimeout(timer.current);

            socket.current?.disconnect();
            socket.current = null;
        };

    }, []);

    // TYPING EVENT
    useEffect(() => {

        if (!userName || !socket.current) return;

        if (text.trim()) {
            socket.current.emit("typing", userName);

            clearTimeout(timer.current);

            timer.current = setTimeout(() => {
                socket.current?.emit("stopTyping", userName);
            }, 1000);

        } else {
            clearTimeout(timer.current);
            socket.current.emit("stopTyping", userName);
        }

        return () => {
            clearTimeout(timer.current);
        };

    }, [text, userName]);

    // SUBMIT USERNAME
    function handleNameSubmit(e) {
        e.preventDefault();

        const trimmed = inputName.trim();

        if (!trimmed) return;

        socket.current.emit("joinRoom", trimmed);

        setUserName(trimmed);
        setShowNamePopup(false);
    }

    // SEND MESSAGE
    function sendMessage() {

        const t = text.trim();

        if (!t || !userName) return;

        const msg = {
            id: Date.now(),
            sender: userName,
            text: t,
            ts: Date.now()
        };

        socket.current.emit("chatMessage", msg);

        setText("");
    }

    // ENTER KEY
    function handleKeyDown(e) {

        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }

    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-zinc-100 p-4 font-inter">

            {/* USERNAME POPUP */}
            {showNamePopup && (
                <NamePopup
                    inputName={inputName}
                    setInputName={setInputName}
                    handleNameSubmit={handleNameSubmit}
                />
            )}

            {/* CHAT WINDOW */}
            {!showNamePopup && (

                <div className="w-full max-w-2xl h-[90vh] bg-white rounded-xl shadow-md flex flex-col overflow-hidden">

                    {/* HEADER */}
                    <ChatHeader
                        userName={userName}
                        typers={typers}
                    />

                    {/* MESSAGES */}
                    <MessageList
                        messages={messages}
                        userName={userName}
                    />

                    {/* MESSAGE INPUT */}
                    <MessageInput
                        text={text}
                        setText={setText}
                        sendMessage={sendMessage}
                        handleKeyDown={handleKeyDown}
                    />

                </div>

            )}

        </div>
    );
}
