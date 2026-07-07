import React, { useState } from 'react';
import Cookies from 'universal-cookie';

import { ChatProvider, useChat } from './context/ChatContext';
import { ChannelContainer, ChannelListContainer, Auth } from './components';

import './App.css';

const cookies = new Cookies();

const authToken = cookies.get('token');

const ConnectionBanner = () => {
    const { connected } = useChat();

    if (connected) return null;

    return (
        <div className="connection-banner">
            Connection lost — reconnecting...
        </div>
    );
};

const App = () => {
    const [createType, setCreateType] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    if (!authToken) return <Auth />;

    return (
        <ChatProvider>
            <div className="app__wrapper">
                <ConnectionBanner />
                <ChannelListContainer
                    isCreating={isCreating}
                    setIsCreating={setIsCreating}
                    setCreateType={setCreateType}
                    setIsEditing={setIsEditing}
                />
                <ChannelContainer
                    isCreating={isCreating}
                    setIsCreating={setIsCreating}
                    isEditing={isEditing}
                    setIsEditing={setIsEditing}
                    createType={createType}
                />
            </div>
        </ChatProvider>
    );
};

export default App;
