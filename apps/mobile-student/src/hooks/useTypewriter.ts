import { useState, useEffect } from 'react';

export const useTypewriter = (texts: string[], typingSpeed = 70, deletingSpeed = 40, pauseTime = 1500) => {
    const [textIndex, setTextIndex] = useState(0);
    const [charIndex, setCharIndex] = useState(0);
    const [isDeleting, setIsDeleting] = useState(false);
    const [displayText, setDisplayText] = useState('');

    useEffect(() => {
        if (!texts || texts.length === 0) return;
        
        const currentText = texts[textIndex];
        let timeout: ReturnType<typeof setTimeout>;

        if (isDeleting) {
            if (charIndex > 0) {
                timeout = setTimeout(() => {
                    setCharIndex(prev => prev - 1);
                    setDisplayText(currentText.substring(0, charIndex - 1));
                }, deletingSpeed);
            } else {
                setIsDeleting(false);
                setTextIndex((prev) => (prev + 1) % texts.length);
            }
        } else {
            if (charIndex < currentText.length) {
                timeout = setTimeout(() => {
                    setCharIndex(prev => prev + 1);
                    setDisplayText(currentText.substring(0, charIndex + 1));
                }, typingSpeed);
            } else {
                timeout = setTimeout(() => {
                    setIsDeleting(true);
                }, pauseTime);
            }
        }

        return () => clearTimeout(timeout);
    }, [charIndex, isDeleting, textIndex, texts, typingSpeed, deletingSpeed, pauseTime]);

    return displayText;
};
