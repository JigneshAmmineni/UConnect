import React from 'react';

// Small replacement for stream-chat-react's <Avatar />: shows the user's
// image if one is set, otherwise their initial on a colored circle.
const Avatar = ({ image, name = '', size = 32 }) => {
    const style = {
        width: size,
        height: size,
        borderRadius: '50%',
        flexShrink: 0,
    };

    if (image) {
        return <img src={image} alt={name} style={{ ...style, objectFit: 'cover' }} />;
    }

    return (
        <div className="avatar__fallback" style={{ ...style, fontSize: size / 2 }}>
            {name.charAt(0).toUpperCase()}
        </div>
    );
};

export default Avatar;
