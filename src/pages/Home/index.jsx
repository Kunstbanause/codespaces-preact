import { SpectralAnalyzer } from '../../components/SpectralAnalyzer.jsx';
import './style.css';

export function Home() {
	return (
		<div class="home">
			<h1>Spectral Analyzer</h1>
			<p class="subtitle">Upload or drag and drop an MP3 to visualize the audio spectrum</p>
			<SpectralAnalyzer />
		</div>
	);
}

function Resource(props) {
	return (
		<a href={props.href} target="_blank" class="resource">
			<h2>{props.title}</h2>
			<p>{props.description}</p>
		</a>
	);
}
