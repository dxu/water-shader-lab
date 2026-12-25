import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.mjs';

// The scans are packed with meshoptimizer, so reading them takes its decoder.
export const models=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
