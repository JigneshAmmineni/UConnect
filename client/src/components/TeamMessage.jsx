import React from 'react';

import Avatar from './Avatar';

const formatTime = (isoString) => {
    const date = new Date(isoString);
    const today = new Date();
    const sameDay = date.toDateString() === today.toDateString();

    const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return sameDay ? time : `${date.toLocaleDateString()} ${time}`;
};

const TeamMessage = ({ message, isOwn }) => {
    return (
        <div className={`team-message${isOwn ? ' team-message--own' : ''}`}>
            <Avatar image={message.avatarURL} name={message.fullName} size={32} />
            <div className="team-message__content">
                <div className="team-message__meta">
                    <span className="team-message__author">{message.fullName}</span>
                    <span className="team-message__time">{formatTime(message.createdAt)}</span>
                </div>
                <p className="team-message__text">{message.text}</p>
            </div>
        </div>
    );
};

export default TeamMessage;
