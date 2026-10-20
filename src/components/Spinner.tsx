/** The Apple activity indicator: twelve rounded spokes fading in turn.
 *  Under reduced motion the spokes stay still at graded opacity. */
export default function Spinner({
  size = 22,
  label,
  className = "",
}: {
  size?: number;
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={`apple-spinner ${className}`}
      style={{ width: size, height: size }}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {Array.from({ length: 12 }, (_, i) => (
        <i
          key={i}
          style={{
            transform: `rotate(${i * 30}deg)`,
            animationDelay: `${(i - 12) / 12}s`,
          }}
        />
      ))}
    </span>
  );
}
