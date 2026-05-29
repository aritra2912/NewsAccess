
import React from 'react';

interface BionicTextProps {
  text: string;
  enabled: boolean;
}

const BionicText: React.FC<BionicTextProps> = ({ text, enabled }) => {
  if (!enabled) return <>{text}</>;

  const words = text.split(' ');
  return (
    <>
      {words.map((word, idx) => {
        if (word.length <= 1) return <span key={idx}>{word} </span>;
        
        // Take roughly half the word or first 3 chars
        const boldPartLength = Math.max(1, Math.floor(word.length * 0.4));
        const boldPart = word.substring(0, boldPartLength);
        const rest = word.substring(boldPartLength);

        return (
          <span key={idx} className="inline-block mr-1">
            <strong className="font-bold opacity-100">{boldPart}</strong>
            <span className="opacity-80">{rest}</span>
            {' '}
          </span>
        );
      })}
    </>
  );
};

export default BionicText;
