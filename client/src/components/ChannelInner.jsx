import React, { useEffect, useRef, useState } from 'react';

import { useChat } from '../context/ChatContext';
import { TeamMessage } from './';
import { ChannelInfo } from '../assets';
import Avatar from './Avatar';

// How long after the last keystroke we consider the user done typing
const TYPING_IDLE_MS = 2000;

const MessageInput = () => {
    const { sendMessage, startTyping, stopTyping } = useChat();
    const [text, setText] = useState('');
    const typingRef = useRef({ isTyping: false, timer: null });

    // Emit typing:start on the first keystroke, then typing:stop once the
    // user goes idle - so other members see "X is typing..." live.
    const handleChange = (event) => {
        setText(event.target.value);

        const state = typingRef.current;
        if (!state.isTyping) {
            state.isTyping = true;
            startTyping();
        }
        clearTimeout(state.timer);
        state.timer = setTimeout(() => {
            state.isTyping = false;
            stopTyping();
        }, TYPING_IDLE_MS);
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        if (!text.trim()) return;

        sendMessage(text);
        setText('');

        const state = typingRef.current;
        clearTimeout(state.timer);
        state.isTyping = false;
        stopTyping();
    };

    useEffect(() => () => clearTimeout(typingRef.current.timer), []);

    return (
        <form className="message-input__form" onSubmit={handleSubmit}>
            <input
                className="message-input__input"
                value={text}
                onChange={handleChange}
                placeholder="Type your message"
            />
            <button className="message-input__button" type="submit" disabled={!text.trim()}>
                Send
            </button>
        </form>
    );
};

const TypingIndicator = () => {
    const { typingUsers } = useChat();
    const names = Object.values(typingUsers);

    if (!names.length) return <div className="typing-indicator" />;

    return (
        <div className="typing-indicator">
            {names.join(', ')} {names.length === 1 ? 'is' : 'are'} typing...
        </div>
    );
};

const MessageList = () => {
    const { messages, user } = useChat();
    const bottomRef = useRef(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    if (!messages.length) {
        return (
            <div className="channel-empty__container message-list">
                <p className="channel-empty__first">This is the beginning of your chat history.</p>
                <p className="channel-empty__second">Send a message to get the conversation going!</p>
            </div>
        );
    }

    return (
        <div className="message-list">
            {messages.map((message) => (
                <TeamMessage key={message.id} message={message} isOwn={message.userId === user.id} />
            ))}
            <div ref={bottomRef} />
        </div>
    );
};

const TeamChannelHeader = ({ setIsEditing }) => {
    const { activeChannel, onlineCounts, user } = useChat();

    const MessagingHeader = () => {
        const others = (activeChannel.memberNames || []).filter((m) => m.id !== user.id);
        const shown = others.slice(0, 3);
        const additionalMembers = others.length - 3;

        if (activeChannel.type === 'messaging') {
            return (
                <div className="team-channel-header__name-wrapper">
                    {shown.map((member) => (
                        <div key={member.id} className="team-channel-header__name-multi">
                            <Avatar name={member.fullName} size={32} />
                            <p className="team-channel-header__name user">{member.fullName}</p>
                        </div>
                    ))}

                    {additionalMembers > 0 && (
                        <p className="team-channel-header__name user">and {additionalMembers} more</p>
                    )}
                </div>
            );
        }

        return (
            <div className="team-channel-header__channel-wrapper">
                <p className="team-channel-header__name"># {activeChannel.name}</p>
                <span style={{ display: 'flex' }} onClick={() => setIsEditing(true)}>
                    <ChannelInfo />
                </span>
            </div>
        );
    };

    const getWatcherText = (watchers) => {
        if (!watchers) return 'No users online';
        if (watchers === 1) return '1 user online';
        return `${watchers} users online`;
    };

    return (
        <div className="team-channel-header__container">
            <MessagingHeader />
            <div className="team-channel-header__right">
                <p className="team-channel-header__right-text">
                    {getWatcherText(onlineCounts[activeChannel.id])}
                </p>
            </div>
        </div>
    );
};

const ChannelInner = ({ setIsEditing }) => {
    return (
        <div className="channel-inner__wrapper">
            <TeamChannelHeader setIsEditing={setIsEditing} />
            <MessageList />
            <TypingIndicator />
            <MessageInput />
        </div>
    );
};

export default ChannelInner;
