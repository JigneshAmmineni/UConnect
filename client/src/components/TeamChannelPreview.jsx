import React from 'react';

import { useChat } from '../context/ChatContext';
import Avatar from './Avatar';

const TeamChannelPreview = ({ setIsCreating, setIsEditing, setToggleContainer, channel, type }) => {
    const { activeChannel, setActiveChannelId, user } = useChat();

    const ChannelPreview = () => (
        <p className="channel-preview__item">
            # {channel.name}
        </p>
    );

    const DirectPreview = () => {
        const others = (channel.memberNames || []).filter((m) => m.id !== user.id);
        const label = others.length ? others.map((m) => m.fullName).join(', ') : channel.name;

        return (
            <div className="channel-preview__item single">
                <Avatar name={label} size={24} />
                <p>{label}</p>
            </div>
        );
    };

    return (
        <div
            className={
                channel.id === activeChannel?.id
                    ? 'channel-preview__wrapper__selected'
                    : 'channel-preview__wrapper'
            }
            onClick={() => {
                setIsCreating(false);
                setIsEditing(false);
                setActiveChannelId(channel.id);
                if (setToggleContainer) {
                    setToggleContainer((prevState) => !prevState);
                }
            }}
        >
            {type === 'team' ? <ChannelPreview /> : <DirectPreview />}
        </div>
    );
};

export default TeamChannelPreview;
