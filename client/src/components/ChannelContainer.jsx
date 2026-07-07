import React from 'react';

import { useChat } from '../context/ChatContext';
import { ChannelInner, CreateChannel, EditChannel } from './';

const ChannelContainer = ({ isCreating, setIsCreating, isEditing, setIsEditing, createType }) => {
    const { activeChannel } = useChat();

    if (isCreating) {
        return (
            <div className="channel__container">
                <CreateChannel createType={createType} setIsCreating={setIsCreating} />
            </div>
        );
    }

    if (isEditing) {
        return (
            <div className="channel__container">
                <EditChannel setIsEditing={setIsEditing} />
            </div>
        );
    }

    if (!activeChannel) {
        return (
            <div className="channel__container">
                <div className="channel-empty__container">
                    <p className="channel-empty__first">Welcome to UConnect!</p>
                    <p className="channel-empty__second">Select a class community or direct message to start chatting.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="channel__container">
            <ChannelInner setIsEditing={setIsEditing} />
        </div>
    );
};

export default ChannelContainer;
