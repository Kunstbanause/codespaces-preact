import { useEffect, useRef, useState } from 'preact/hooks';
import '../styles/spectral-analyzer.css';

export function SpectralAnalyzer() {
	const canvasRef = useRef(null);
	const audioRef = useRef(null);
	const audioContextRef = useRef(null);
	const analyzerRef = useRef(null);
	const dataArrayRef = useRef(null);
	const animationIdRef = useRef(null);
	const dropZoneRef = useRef(null);
	const audioConnectedRef = useRef(false);

	const [isPlaying, setIsPlaying] = useState(false);
	const [duration, setDuration] = useState(0);
	const [currentTime, setCurrentTime] = useState(0);
	const [isDraggingPlayhead, setIsDraggingPlayhead] = useState(false);
	const [hasAudio, setHasAudio] = useState(false);

	// Setup audio context and analyzer on mount
	useEffect(() => {
		const setupAudioSystem = async () => {
			try {
				const AudioContext = window.AudioContext || window.webkitAudioContext;
				const context = new AudioContext();
				
				// Create analyzer
				const analyzer = context.createAnalyser();
				analyzer.fftSize = 2048;
				
				audioContextRef.current = context;
				analyzerRef.current = analyzer;
				dataArrayRef.current = new Uint8Array(analyzer.frequencyBinCount);

				console.log('Audio system setup complete');
			} catch (error) {
				console.error('Error setting up audio system:', error);
			}
		};

		setupAudioSystem();
	}, []);

	// Connect audio element when file is selected
	const connectAudioElement = () => {
		if (audioConnectedRef.current) return;
		
		try {
			const audio = audioRef.current;
			const context = audioContextRef.current;
			const analyzer = analyzerRef.current;

			if (!audio || !context || !analyzer) {
				console.error('Missing audio element or context');
				return;
			}

			// Create source and connect it
			const source = context.createMediaElementAudioSource(audio);
			source.connect(analyzer);
			analyzer.connect(context.destination);

			audioConnectedRef.current = true;
			console.log('Audio element connected successfully');
		} catch (error) {
			console.error('Error connecting audio element:', error);
			audioConnectedRef.current = false;
		}
	};

	// Handle file selection
	const handleFileSelect = (file) => {
		if (file && file.type.startsWith('audio/')) {
			const url = URL.createObjectURL(file);
			const audio = audioRef.current;
			
			if (audio) {
				// Connect audio element first
				audio.src = url;
				connectAudioElement();
				
				// Resume context if suspended
				if (audioContextRef.current?.state === 'suspended') {
					audioContextRef.current.resume();
				}
				
				// Auto-play
				audio.play().catch(e => console.error('Play error:', e));
				setIsPlaying(true);
				setHasAudio(true);
			}
		}
	};

	// Handle file input change
	const handleInputChange = (e) => {
		const file = e.target.files?.[0];
		if (file) handleFileSelect(file);
	};

	// Handle drag and drop
	const handleDragOver = (e) => {
		e.preventDefault();
		e.stopPropagation();
		dropZoneRef.current?.classList.add('dragging');
	};

	const handleDragLeave = (e) => {
		e.preventDefault();
		e.stopPropagation();
		dropZoneRef.current?.classList.remove('dragging');
	};

	const handleDrop = (e) => {
		e.preventDefault();
		e.stopPropagation();
		dropZoneRef.current?.classList.remove('dragging');

		const file = e.dataTransfer?.files?.[0];
		if (file) handleFileSelect(file);
	};

	// Handle playhead click and drag
	const handlePlayheadInteraction = (e, isMouseDown) => {
		const canvas = canvasRef.current;
		if (!canvas || !audioRef.current) return;

		const rect = canvas.getBoundingClientRect();
		const x = e.clientX - rect.left;
		const percentage = Math.max(0, Math.min(1, x / rect.width));
		const newTime = percentage * duration;

		audioRef.current.currentTime = newTime;
		setCurrentTime(newTime);

		if (isMouseDown) {
			setIsDraggingPlayhead(true);
		}
	};

	const handleMouseUp = () => {
		setIsDraggingPlayhead(false);
	};

	const handleMouseMove = (e) => {
		if (isDraggingPlayhead) {
			handlePlayheadInteraction(e, false);
		}
	};

	// Draw spectral analyzer
	const draw = () => {
		const canvas = canvasRef.current;
		if (!canvas || !analyzerRef.current || !dataArrayRef.current) {
			animationIdRef.current = requestAnimationFrame(draw);
			return;
		}

		const ctx = canvas.getContext('2d');
		analyzerRef.current.getByteFrequencyData(dataArrayRef.current);

		// Clear canvas
		ctx.fillStyle = '#0a0a0a';
		ctx.fillRect(0, 0, canvas.width, canvas.height);

		// Draw frequency bars
		const barWidth = canvas.width / dataArrayRef.current.length;
		let x = 0;

		for (let i = 0; i < dataArrayRef.current.length; i++) {
			const value = dataArrayRef.current[i];
			const percent = value / 255;
			const height = canvas.height * percent;

			// Yellow to orange gradient
			const hue = 40 - percent * 20; // 40 (yellow) to 20 (orange)
			const saturation = 90 + percent * 10; // 90-100%
			const lightness = 45 + percent * 10; // 45-55%

			ctx.fillStyle = `hsl(${hue}, ${saturation}%, ${lightness}%)`;
			ctx.fillRect(x, canvas.height - height, barWidth - 1, height);

			x += barWidth;
		}

		// Draw playhead
		const playheadPosition = duration > 0 ? (currentTime / duration) * canvas.width : 0;
		ctx.strokeStyle = '#ffffff';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(playheadPosition, 0);
		ctx.lineTo(playheadPosition, canvas.height);
		ctx.stroke();

		animationIdRef.current = requestAnimationFrame(draw);
	};

	// Update time info
	useEffect(() => {
		const audio = audioRef.current;
		if (!audio) return;

		const updateTime = () => {
			if (!isDraggingPlayhead) {
				setCurrentTime(audio.currentTime);
			}
		};

		const updateDuration = () => {
			setDuration(audio.duration);
		};

		const handlePlay = () => setIsPlaying(true);
		const handlePause = () => setIsPlaying(false);
		const handleEnded = () => setIsPlaying(false);

		audio.addEventListener('timeupdate', updateTime);
		audio.addEventListener('loadedmetadata', updateDuration);
		audio.addEventListener('play', handlePlay);
		audio.addEventListener('pause', handlePause);
		audio.addEventListener('ended', handleEnded);

		return () => {
			audio.removeEventListener('timeupdate', updateTime);
			audio.removeEventListener('loadedmetadata', updateDuration);
			audio.removeEventListener('play', handlePlay);
			audio.removeEventListener('pause', handlePause);
			audio.removeEventListener('ended', handleEnded);
		};
	}, [isDraggingPlayhead]);

	// Start animation loop
	useEffect(() => {
		animationIdRef.current = requestAnimationFrame(draw);
		return () => cancelAnimationFrame(animationIdRef.current);
	}, [currentTime, duration, isDraggingPlayhead]);

	// Attach event listeners for playhead dragging
	useEffect(() => {
		window.addEventListener('mousemove', handleMouseMove);
		window.addEventListener('mouseup', handleMouseUp);
		return () => {
			window.removeEventListener('mousemove', handleMouseMove);
			window.removeEventListener('mouseup', handleMouseUp);
		};
	}, [isDraggingPlayhead]);

	const formatTime = (seconds) => {
		if (!seconds || !isFinite(seconds)) return '0:00';
		const mins = Math.floor(seconds / 60);
		const secs = Math.floor(seconds % 60);
		return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
	};

	return (
		<div class="spectral-analyzer-container">
			{!hasAudio && (
				<div
					class="drop-zone"
					ref={dropZoneRef}
					onDragOver={handleDragOver}
					onDragLeave={handleDragLeave}
					onDrop={handleDrop}
				>
					<div class="drop-zone-content">
						<p>Drag and drop an MP3 file here</p>
						<p class="or-text">or</p>
						<label class="file-input-label">
							Choose File
							<input
								type="file"
								accept="audio/*"
								onChange={handleInputChange}
								class="file-input"
							/>
						</label>
					</div>
				</div>
			)}

			<div class="analyzer-section">
				<canvas
					ref={canvasRef}
					width={800}
					height={300}
					class="spectrum-canvas"
					onMouseDown={(e) => handlePlayheadInteraction(e, true)}
					onMouseMove={handleMouseMove}
				/>

				{hasAudio && (
					<div class="controls">
						<button
							class="play-button"
							onClick={() => {
								if (audioContextRef.current?.state === 'suspended') {
									audioContextRef.current.resume();
								}
								if (isPlaying) {
									audioRef.current?.pause();
								} else {
									audioRef.current?.play();
								}
							}}
						>
							{isPlaying ? 'Pause' : 'Play'}
						</button>
						<div class="time-display">
							<span>{formatTime(currentTime)}</span>
							<span> / </span>
							<span>{formatTime(duration)}</span>
						</div>
					</div>
				)}
			</div>

			<audio ref={audioRef} crossOrigin="anonymous" />
		</div>
	);
}
