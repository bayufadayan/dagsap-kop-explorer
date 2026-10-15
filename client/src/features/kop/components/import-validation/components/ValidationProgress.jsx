import { AlertCircle, Check, Circle } from "lucide-react";

const steps = ["Validasi File", "Format Tabel", "Validasi Data"];

function ValidationProgress({ currentStep, hasError = false }) {
  return (
    <ol className="validation-progress" aria-label="Progres validasi impor">
      {steps.map((label, index) => {
        const step = index + 1;
        const isComplete = step < currentStep;
        const isCurrent = step === currentStep;
        const completeClass = isComplete
          ? " validation-progress__step--complete"
          : "";
        const currentClass = isCurrent
          ? " validation-progress__step--current"
          : "";
        const errorClass = isCurrent && hasError
          ? " validation-progress__step--error"
          : "";

        return (
          <li
            className={`validation-progress__step${completeClass}${currentClass}${errorClass}`}
            key={label}
          >
            <span className="validation-progress__marker">
              {isComplete ? (
                <Check aria-hidden="true" size={12} strokeWidth={2.7} />
              ) : isCurrent && hasError ? (
                <AlertCircle aria-hidden="true" size={15} strokeWidth={2.2} />
              ) : isCurrent ? (
                step
              ) : (
                <Circle aria-hidden="true" size={12} strokeWidth={2} />
              )}
            </span>
            <span>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default ValidationProgress;
