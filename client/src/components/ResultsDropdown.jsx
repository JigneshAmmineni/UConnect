import React from 'react';

import { useChat } from '../context/ChatContext';
import Avatar from './Avatar';

const ChannelResult = ({ channel, setQuery, setToggleContainer }) => {
  const { setActiveChannelId } = useChat();

  return (
    <div
      onClick={() => {
        setActiveChannelId(channel.id);
        setQuery('');
        if (setToggleContainer) {
          setToggleContainer((prevState) => !prevState);
        }
      }}
      className='channel-search__result-container'
    >
      <div className='result-hashtag'>#</div>
      <p className='channel-search__result-text'>{channel.name}</p>
    </div>
  );
};

const UserResult = ({ user, setQuery, setToggleContainer }) => {
  const { createChannel } = useChat();

  return (
    <div
      onClick={async () => {
        // createChannel reuses the existing 1:1 DM if there is one
        await createChannel({ name: user.fullName, type: 'messaging', members: [user.id] });
        setQuery('');
        if (setToggleContainer) {
          setToggleContainer((prevState) => !prevState);
        }
      }}
      className='channel-search__result-container'
    >
      <div className='channel-search__result-user'>
        <Avatar image={user.avatarURL} name={user.fullName} size={24} />
        <p className='channel-search__result-text'>{user.fullName}</p>
      </div>
    </div>
  );
};

const ResultsDropdown = ({ teamChannels, directUsers, loading, setQuery, setToggleContainer }) => {
  return (
    <div className='channel-search__results'>
      <p className='channel-search__results-header'>Channels</p>
      {loading && !teamChannels.length && (
        <p className='channel-search__results-header'>
          <i>Loading...</i>
        </p>
      )}
      {!loading && !teamChannels.length ? (
        <p className='channel-search__results-header'>
          <i>No channels found</i>
        </p>
      ) : (
        teamChannels?.map((channel) => (
          <ChannelResult
            key={channel.id}
            channel={channel}
            setQuery={setQuery}
            setToggleContainer={setToggleContainer}
          />
        ))
      )}
      <p className='channel-search__results-header'>Users</p>
      {loading && !directUsers.length && (
        <p className='channel-search__results-header'>
          <i>Loading...</i>
        </p>
      )}
      {!loading && !directUsers.length ? (
        <p className='channel-search__results-header'>
          <i>No users found</i>
        </p>
      ) : (
        directUsers?.map((user) => (
          <UserResult
            key={user.id}
            user={user}
            setQuery={setQuery}
            setToggleContainer={setToggleContainer}
          />
        ))
      )}
    </div>
  );
};

export default ResultsDropdown;
