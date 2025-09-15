import React from 'react';
import './Card.css';

const Card = ({ 
  children, 
  className = '', 
  padding = 'large',
  shadow = 'medium',
  ...props 
}) => {
  const cardClass = `card card--padding-${padding} card--shadow-${shadow} ${className}`;
  
  return (
    <div className={cardClass} {...props}>
      {children}
    </div>
  );
};

export default Card;
