import React from 'react';
import { User, Clock, Trash2 } from 'lucide-react';

interface RecognizedFace {
  id: string;
  name: string;
  confidence: number;
  timestamp: Date;
  image?: string;
  department?: string;
  role?: string;
}

interface RecognizedFacesSidebarProps {
  recognizedFaces: RecognizedFace[];
  isActive: boolean;
  onClearHistory?: () => void;
  onFaceClick?: (face: RecognizedFace) => void;
}

export const RecognizedFacesSidebar: React.FC<RecognizedFacesSidebarProps> = ({
  recognizedFaces,
  isActive,
  onClearHistory,
  onFaceClick
}) => {
  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.9) return 'text-green-600';
    if (confidence >= 0.8) return 'text-blue-600';
    if (confidence >= 0.7) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getConfidenceBadgeColor = (confidence: number) => {
    if (confidence >= 0.9) return 'bg-green-100 text-green-800';
    if (confidence >= 0.8) return 'bg-blue-100 text-blue-800';
    if (confidence >= 0.7) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  const formatTime = (timestamp: Date) => {
    return timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const formatDate = (timestamp: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - timestamp.getTime();
    const diffSeconds = Math.floor(diffMs / 1000);
    const diffMinutes = Math.floor(diffSeconds / 60);
    const diffHours = Math.floor(diffMinutes / 60);

    if (diffSeconds < 60) {
      return `${diffSeconds}s ago`;
    } else if (diffMinutes < 60) {
      return `${diffMinutes}m ago`;
    } else if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else {
      return timestamp.toLocaleDateString();
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <h3 className="text-lg font-semibold">Recognized Faces</h3>
        {recognizedFaces.length > 0 && onClearHistory && (
          <button
            onClick={onClearHistory}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
            title="Clear history"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Status */}
      <div className="p-4 border-b">
        <div className={`flex items-center gap-2 text-sm ${
          isActive ? 'text-green-600' : 'text-gray-500'
        }`}>
          <div className={`w-2 h-2 rounded-full ${
            isActive ? 'bg-green-500 animate-pulse' : 'bg-gray-400'
          }`}></div>
          {isActive ? 'Live Recognition Active' : 'Recognition Stopped'}
        </div>
        <div className="text-xs text-gray-500 mt-1">
          {recognizedFaces.length} face{recognizedFaces.length !== 1 ? 's' : ''} recognized
        </div>
      </div>

      {/* Faces List */}
      <div className="flex-1 overflow-y-auto">
        {recognizedFaces.length === 0 ? (
          <div className="p-6 text-center">
            <User className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 text-sm">
              {isActive ? 'No faces recognized yet' : 'Start recognition to see detected faces'}
            </p>
          </div>
        ) : (
          <div className="space-y-2 p-2">
            {recognizedFaces.map((face) => (
              <div
                key={face.id}
                className={`p-3 bg-white border rounded-lg shadow-sm cursor-pointer hover:shadow-md transition-all ${
                  onFaceClick ? 'hover:bg-gray-50' : ''
                }`}
                onClick={() => onFaceClick?.(face)}
              >
                <div className="flex items-start gap-3">
                  {/* Avatar or Image */}
                  <div className="flex-shrink-0">
                    {face.image ? (
                      <img
                        src={face.image}
                        alt={face.name}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                        <User className="w-5 h-5 text-gray-500" />
                      </div>
                    )}
                  </div>

                  {/* Face Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium text-gray-900 truncate">
                        {face.name}
                      </h4>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        getConfidenceBadgeColor(face.confidence)
                      }`}>
                        {Math.round(face.confidence * 100)}%
                      </span>
                    </div>

                    {/* Additional Info */}
                    {(face.department || face.role) && (
                      <div className="text-xs text-gray-500 mt-1">
                        {face.role && (
                          <span>{face.role}</span>
                        )}
                        {face.role && face.department && (
                          <span className="mx-1">•</span>
                        )}
                        {face.department && (
                          <span>{face.department}</span>
                        )}
                      </div>
                    )}

                    {/* Timestamp */}
                    <div className="flex items-center gap-1 text-xs text-gray-400 mt-1">
                      <Clock className="w-3 h-3" />
                      <span>{formatTime(face.timestamp)}</span>
                      <span className="mx-1">•</span>
                      <span>{formatDate(face.timestamp)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Statistics */}
      {recognizedFaces.length > 0 && (
        <div className="border-t p-4 bg-gray-50">
          <div className="text-xs text-gray-600 space-y-1">
            <div className="flex justify-between">
              <span>Total Recognitions:</span>
              <span className="font-medium">{recognizedFaces.length}</span>
            </div>
            <div className="flex justify-between">
              <span>Unique Persons:</span>
              <span className="font-medium">
                {new Set(recognizedFaces.map(f => f.name)).size}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Avg. Confidence:</span>
              <span className={`font-medium ${getConfidenceColor(
                recognizedFaces.reduce((sum, face) => sum + face.confidence, 0) / recognizedFaces.length
              )}`}>
                {Math.round((recognizedFaces.reduce((sum, face) => sum + face.confidence, 0) / recognizedFaces.length) * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};