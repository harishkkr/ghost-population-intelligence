import React from 'react';

export default function Card({ children, className = '', title, eyebrow, ...props }) {
  return (
    <div className={`glass-card ${className}`.trim()} {...props}>
      {eyebrow && <div className="kpi-label">{eyebrow}</div>}
      {title && <h3 className="gpi-card-title">{title}</h3>}
      {children}
    </div>
  );
}
