import { useEffect } from 'react';

/**
 * Fires a callback when a click occurs outside the given ref element.
 * @param {React.RefObject} ref      - The element to monitor
 * @param {Function} callback        - Called when an outside click is detected
 */
export function useClickOutside(ref, callback) {
  useEffect(() => {
    function handleClick(event) {
      if (ref.current && !ref.current.contains(event.target)) {
        callback(event);
      }
    }

    document.addEventListener('mousedown', handleClick);
    document.addEventListener('touchstart', handleClick);

    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('touchstart', handleClick);
    };
  }, [ref, callback]);
}
