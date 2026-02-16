import { X, Download } from "lucide-react";
import { useState, useEffect } from "react";

interface RecorderPopupProps {
  videoBlob: Blob;
  onDownload: () => void;
  onClose: () => void;
}

const RecorderPopup = ({ videoBlob, onDownload, onClose }: RecorderPopupProps) => {
  const [videoUrl, setVideoUrl] = useState<string>("");
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(videoBlob);
    setVideoUrl(url);
    
    // 초기에는 보이지 않게 시작하고, 약간의 지연 후 나타남
    setIsVisible(false);
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 100);

    return () => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
    };
  }, [videoBlob]);

  const handleDownload = () => {
    const url = URL.createObjectURL(videoBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gravity-pixel-timelapse-${Date.now()}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onDownload();
  };

  return (
    <div 
      className="fixed top-6 right-6 z-50 transition-all duration-500 ease-out"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(-10px)',
        pointerEvents: isVisible ? 'auto' : 'none',
      }}
    >
      <div className="bg-slate-900/95 backdrop-blur-xl rounded-2xl border border-slate-700/50 shadow-2xl shadow-black/50 p-4 w-80">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-100">녹화 완료</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 transition-colors"
            title="닫기"
          >
            <X size={16} />
          </button>
        </div>

        {/* Video Preview */}
        <div className="mb-4 rounded-lg overflow-hidden bg-slate-950 border border-slate-700/50">
          {videoUrl && (
            <video
              src={videoUrl}
              controls
              className="w-full h-auto max-h-48"
              autoPlay
              loop
              muted
            />
          )}
        </div>

        {/* Download Button */}
        <button
          onClick={handleDownload}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-yellow-400/10 hover:bg-yellow-400/20 text-yellow-400 rounded-lg font-medium transition-all duration-200 border border-yellow-400/20 hover:border-yellow-400/40"
        >
          <Download size={16} />
          <span>Download .webm</span>
        </button>
      </div>
    </div>
  );
};

export default RecorderPopup;
