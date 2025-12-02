import { Check, Loader2, Sparkles, CircleDashed, ChevronDown } from 'lucide-react';
import { useState } from 'react';

interface ProgressStep {
  id: string;
  label: string;
  sublabel?: string;
  status: 'pending' | 'in_progress' | 'completed';
  details?: string[];
}

interface PlanningProgressProps {
  steps: ProgressStep[];
}

export default function PlanningProgress({ steps }: PlanningProgressProps) {
  const [expandedSteps, setExpandedSteps] = useState<Set<string>>(new Set());

  const toggleStep = (stepId: string) => {
    const newExpanded = new Set(expandedSteps);
    if (newExpanded.has(stepId)) {
      newExpanded.delete(stepId);
    } else {
      newExpanded.add(stepId);
    }
    setExpandedSteps(newExpanded);
  };

  return (
    <div className="space-y-1">
      {steps.map((step) => (
        <div key={step.id} className="rounded-lg overflow-hidden">
          <div className="flex items-start gap-3 p-2">
            {/* Status Icon */}
            <div className="flex-shrink-0 mt-0.5">
              {step.status === 'completed' ? (
                <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center">
                  <Check className="w-4 h-4 text-white" />
                </div>
              ) : step.status === 'in_progress' ? (
                <div className="w-6 h-6 rounded-full bg-sky-500 flex items-center justify-center">
                  <Loader2 className="w-4 h-4 text-white animate-spin" />
                </div>
              ) : (
                <div className="w-6 h-6 rounded-full border-2 border-gray-300 bg-white flex items-center justify-center">
                  <CircleDashed className="w-4 h-4 text-gray-400" />
                </div>
              )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <button
                onClick={() => step.details && toggleStep(step.id)}
                className="w-full text-left"
              >
                <div className="flex items-center gap-2">
                  {step.status === 'in_progress' && (
                    <Sparkles className="w-4 h-4 text-sky-500 animate-pulse flex-shrink-0" />
                  )}
                  <h4
                    className={`font-semibold text-sm ${
                      step.status === 'completed'
                        ? 'text-emerald-700'
                        : step.status === 'in_progress'
                        ? 'text-sky-700'
                        : 'text-gray-500'
                    }`}
                  >
                    {step.label}
                  </h4>
                  {step.details && step.details.length > 0 && (
                    <ChevronDown
                      className={`w-4 h-4 text-gray-400 transition-transform ${
                        expandedSteps.has(step.id) ? 'rotate-180' : ''
                      }`}
                    />
                  )}
                </div>
              </button>

              {step.sublabel && (
                <p className="text-xs text-gray-600 mt-0.5">{step.sublabel}</p>
              )}

              {/* Expandable Details */}
              {step.details && step.details.length > 0 && expandedSteps.has(step.id) && (
                <div className="mt-2 space-y-1 pl-1 border-l-2 border-gray-200 ml-2">
                  {step.details.map((detail, idx) => (
                    <p key={idx} className="text-xs text-gray-600 leading-relaxed pl-3">
                      {detail}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
