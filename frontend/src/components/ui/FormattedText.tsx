import React from "react";

interface FormattedTextProps {
  text: string;
  className?: string;
}

/**
 * Safely renders inline **bold** markdown segments as <strong> elements
 * without using dangerouslySetInnerHTML.
 */
export const FormattedText: React.FC<FormattedTextProps> = ({ text, className }) => {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          return (
            <strong key={idx} className="font-bold text-[#0B2545]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
};
