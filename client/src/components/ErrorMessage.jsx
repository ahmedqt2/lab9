export default function ErrorMessage({ error, onRetry }) {
  if (!error) return null;
  const message = typeof error === 'string' ? error : error.message;
  const details = Array.isArray(error.details) ? error.details : [];

  return (
    <div className="error action-message" role="alert">
      <p>{message}</p>
      {details.length > 0 && (
        <ul>{details.map((detail, index) => <li key={index}>{detail}</li>)}</ul>
      )}
      {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
    </div>
  );
}
