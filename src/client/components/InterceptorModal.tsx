import React, { useEffect } from 'react';

export interface InterceptorModalProps {
  command?: string | null;
  isOpen?: boolean;
  onAuthorize: () => void;
  onDeny: () => void;
}

export const InterceptorModal: React.FC<InterceptorModalProps> = ({
  command,
  isOpen = true,
  onAuthorize,
  onDeny,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onDeny();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onDeny]);

  if (!isOpen || !command) {
    return null;
  }

  return (
    <div className="interceptor-modal-overlay">
      <div className="interceptor-modal-container" role="dialog" aria-modal="true">
        <div className="interceptor-modal-header">
          <span className="warning-icon">⚠️</span>
          <h3>Destructive Command Intercepted</h3>
        </div>
        <div className="interceptor-modal-body">
          <p>
            A potentially destructive command was intercepted before execution.
            Review the command details below:
          </p>
          <div className="intercepted-command-box">
            <code>{command}</code>
          </div>
        </div>
        <div className="interceptor-modal-actions">
          <button className="btn-deny" onClick={onDeny}>
            Deny Command
          </button>
          <button className="btn-authorize" onClick={onAuthorize}>
            Authorize Run
          </button>
        </div>
      </div>
    </div>
  );
};

export default InterceptorModal;
