import { cn } from '@utils/classNames';
import './Card.css';

export default function Card({ children, className, padding = true, hoverable = false }) {
  return (
    <div className={cn('card', padding && 'card--padded', hoverable && 'card--hoverable', className)}>
      {children}
    </div>
  );
}

Card.Header = function CardHeader({ children, className }) {
  return <div className={cn('card__header', className)}>{children}</div>;
};

Card.Body = function CardBody({ children, className }) {
  return <div className={cn('card__body', className)}>{children}</div>;
};

Card.Footer = function CardFooter({ children, className }) {
  return <div className={cn('card__footer', className)}>{children}</div>;
};
