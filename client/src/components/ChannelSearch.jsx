import React, { useState, useEffect } from 'react';

import { useChat } from '../context/ChatContext';
import { ResultsDropdown } from './'
import { SearchIcon } from '../assets';

const ChannelSearch = ({ setToggleContainer }) => {
    const { channels, listUsers } = useChat();
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [teamChannels, setTeamChannels] = useState([])
    const [directUsers, setDirectUsers] = useState([])

    useEffect(() => {
        if(!query) {
            setTeamChannels([]);
            setDirectUsers([]);
        }
    }, [query])

    const getResults = async (text) => {
        try {
            const lower = text.toLowerCase();

            // Channels are already in local state; users come from the server
            const matchingChannels = channels.filter(
                (channel) => channel.type === 'team' && channel.name.toLowerCase().includes(lower)
            );

            const users = await listUsers();
            const matchingUsers = users.filter(
                (user) =>
                    user.fullName?.toLowerCase().includes(lower) ||
                    user.username?.toLowerCase().includes(lower)
            );

            setTeamChannels(matchingChannels);
            setDirectUsers(matchingUsers);
        } catch (error) {
            setQuery('')
        }
        setLoading(false);
    }

    const onSearch = (event) => {
        event.preventDefault();

        setLoading(true);
        setQuery(event.target.value);
        getResults(event.target.value)
    }

    return (
        <div className="channel-search__container">
            <div className="channel-search__input__wrapper">
                <div className="channel-serach__input__icon">
                    <SearchIcon />
                </div>
                <input
                    className="channel-search__input__text"
                    placeholder="Search"
                    type="text"
                    value={query}
                    onChange={onSearch}
                />
            </div>
            { query && (
                <ResultsDropdown
                    teamChannels={teamChannels}
                    directUsers={directUsers}
                    loading={loading}
                    setQuery={setQuery}
                    setToggleContainer={setToggleContainer}
                />
            )}
        </div>
    )
}

export default ChannelSearch
