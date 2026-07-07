import React, { useState } from 'react';

import { useChat } from '../context/ChatContext';
import { UserList } from './';
import { CloseCreateChannel } from '../assets';

const ChannelNameInput = ({ channelName = '', setChannelName }) => {
    const handleChange = (event) => {
        event.preventDefault();

        setChannelName(event.target.value);
    }

    return (
        <div className="channel-name-input__wrapper">
            <p>Name</p>
            <input value={channelName} onChange={handleChange} placeholder="channel-name" />
            <p>Add Members</p>
        </div>
    )
}

const EditChannel = ({ setIsEditing }) => {
    const { activeChannel, updateChannel } = useChat();
    const [channelName, setChannelName] = useState(activeChannel?.name);
    const [selectedUsers, setSelectedUsers] = useState([])

    const handleUpdate = async (event) => {
        event.preventDefault();

        if (!activeChannel) return;

        const nameChanged = channelName && channelName !== activeChannel.name;

        await updateChannel({
            channelId: activeChannel.id,
            name: nameChanged ? channelName : undefined,
            addMembers: selectedUsers,
        });

        setChannelName('');
        setIsEditing(false);
        setSelectedUsers([]);
    }

    return (
        <div className="edit-channel__container">
            <div className="edit-channel__header">
                <p>Edit Channel</p>
                <CloseCreateChannel setIsEditing={setIsEditing} />
            </div>
            <ChannelNameInput channelName={channelName} setChannelName={setChannelName} />
            <UserList setSelectedUsers={setSelectedUsers} />
            <div className="edit-channel__button-wrapper" onClick={handleUpdate}>
                <p>Save Changes</p>
            </div>
        </div>
    )
}

export default EditChannel
