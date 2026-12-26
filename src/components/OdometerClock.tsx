const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

function RollingDigit({ value }: { value: string }) {
  const numeric = Number(value);
  const offset = Number.isInteger(numeric) ? numeric : 0;
  return (
    <span className="odometer-drum" aria-hidden="true">
      <span
        className="odometer-strip"
        style={{ transform: `translateY(-${offset}em)` }}
      >
        {DIGITS.map((digit) => (
          <span key={digit} className="odometer-digit">
            {digit}
          </span>
        ))}
      </span>
    </span>
  );
}

interface OdometerClockProps {
  minutes: string;
  seconds: string;
  className?: string;
}

export function OdometerClock({ minutes, seconds, className = '' }: OdometerClockProps) {
  return (
    <div
      className={`font-display-clock select-none leading-none tracking-[-0.03em] ${className}`}
      role="timer"
      aria-live="off"
      aria-label={`${minutes}:${seconds}`}
    >
      <span className="inline-flex items-center">
        {minutes.split('').map((digit, index) => (
          <RollingDigit key={`m-${index}`} value={digit} />
        ))}
        <span className="mx-[0.04em] inline-block -translate-y-[0.04em] opacity-85" aria-hidden="true">
          :
        </span>
        {seconds.split('').map((digit, index) => (
          <RollingDigit key={`s-${index}`} value={digit} />
        ))}
      </span>
    </div>
  );
}
