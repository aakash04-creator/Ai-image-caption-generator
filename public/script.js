document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const browseBtn = document.getElementById('browse-btn');
    const previewContainer = document.getElementById('preview-container');
    const imagePreview = document.getElementById('image-preview');
    const removeImgBtn = document.getElementById('remove-img-btn');
    const generateBtn = document.getElementById('generate-btn');
    const loadingSpinner = document.getElementById('loading-spinner');
    const resultsSection = document.getElementById('results-section');
    const galleryGrid = document.getElementById('gallery-grid');
    
    // Results Elements
    const tmClassEl = document.getElementById('tm-class');
    const detectedObjectsEl = document.getElementById('detected-objects');
    const sceneDescEl = document.getElementById('scene-desc');
    const descCapEl = document.getElementById('desc-cap');
    const createCapEl = document.getElementById('create-cap');
    const accessCapEl = document.getElementById('access-cap');
    const tagsContainer = document.getElementById('tags-container');
    
    // Feedback Elements
    const starRating = document.getElementById('star-rating');
    const feedbackComment = document.getElementById('feedback-comment');
    const submitFeedbackBtn = document.getElementById('submit-feedback');
    const feedbackMsg = document.getElementById('feedback-msg');

    let currentFile = null;
    let currentEntryId = null;

    // Teachable Machine Setup
    // Using a public model for demonstration (you should replace this with your own)
    const URL = "https://teachablemachine.withgoogle.com/models/v_slWHFj/"; // Example model
    let model;

    async function initTeachableMachine() {
        try {
            const modelURL = URL + "model.json";
            const metadataURL = URL + "metadata.json";
            model = await tmImage.load(modelURL, metadataURL);
            console.log("Teachable Machine Model Loaded");
        } catch (error) {
            console.error("Failed to load Teachable Machine model:", error);
            tmClassEl.textContent = "Model Load Error";
        }
    }
    
    // Initialize TM model on page load
    initTeachableMachine();
    loadGallery();

    // Event Listeners for File Upload
    browseBtn.addEventListener('click', () => fileInput.click());
    
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    });

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    removeImgBtn.addEventListener('click', () => {
        currentFile = null;
        imagePreview.src = '';
        previewContainer.classList.add('hidden');
        dropZone.style.display = 'block';
        resultsSection.classList.add('hidden');
        fileInput.value = '';
    });

    function handleFile(file) {
        if (!file.type.startsWith('image/')) {
            alert('Please upload an image file (JPEG, PNG, WebP).');
            return;
        }
        currentFile = file;
        const reader = new FileReader();
        reader.onload = (e) => {
            imagePreview.src = e.target.result;
            dropZone.style.display = 'none';
            previewContainer.classList.remove('hidden');
            resultsSection.classList.add('hidden'); // Hide previous results
        };
        reader.readAsDataURL(file);
    }

    // Generate Captions
    generateBtn.addEventListener('click', async () => {
        if (!currentFile) return;

        // UI updates
        generateBtn.disabled = true;
        previewContainer.classList.add('hidden');
        loadingSpinner.classList.remove('hidden');
        resultsSection.classList.add('hidden');

        try {
            // 1. Teachable Machine Classification
            let tmResult = { className: "Unknown", probability: 0 };
            if (model) {
                const imgElement = new Image();
                imgElement.src = imagePreview.src;
                await new Promise(resolve => imgElement.onload = resolve);
                const predictions = await model.predict(imgElement);
                // Get the highest probability prediction
                const bestPrediction = predictions.reduce((prev, current) => (prev.probability > current.probability) ? prev : current);
                tmResult = bestPrediction;
            }

            // 2. Send to Backend
            const formData = new FormData();
            formData.append('image', currentFile);
            formData.append('classification', JSON.stringify(tmResult));

            const response = await fetch('/api/upload', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error('Failed to process image');
            }

            const data = await response.json();
            
            // 3. Update UI with Results
            displayResults(data);

        } catch (error) {
            console.error("Error:", error);
            alert('An error occurred while generating captions. Please try again.');
        } finally {
            generateBtn.disabled = false;
            previewContainer.classList.remove('hidden');
            loadingSpinner.classList.add('hidden');
        }
    });

    function displayResults(data) {
        currentEntryId = data.id;

        tmClassEl.textContent = data.category || 'Unknown';
        detectedObjectsEl.textContent = data.objects ? data.objects.join(', ') : 'None';
        sceneDescEl.textContent = data.scene || '-';
        
        descCapEl.textContent = data.descriptive || '-';
        createCapEl.textContent = data.creative || '-';
        accessCapEl.textContent = data.accessibility || '-';

        // Tags
        tagsContainer.innerHTML = '';
        if (data.tags && data.tags.length > 0) {
            data.tags.forEach(tag => {
                const span = document.createElement('span');
                span.className = 'tag';
                span.textContent = '#' + tag.replace(/\s+/g, '');
                tagsContainer.appendChild(span);
            });
        }

        // Reset Feedback
        resetFeedback();

        resultsSection.classList.remove('hidden');
        loadGallery(); // Refresh gallery
    }

    // Copy to Clipboard functionality
    document.querySelectorAll('.copy-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const textToCopy = document.getElementById(targetId).textContent;
            
            navigator.clipboard.writeText(textToCopy).then(() => {
                const originalHTML = btn.innerHTML;
                btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--success-color)" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>';
                setTimeout(() => {
                    btn.innerHTML = originalHTML;
                }, 2000);
            });
        });
    });

    // Feedback System
    let currentRating = 0;
    const stars = starRating.querySelectorAll('span');

    stars.forEach(star => {
        star.addEventListener('click', () => {
            currentRating = parseInt(star.getAttribute('data-value'));
            updateStars();
        });
    });

    function updateStars() {
        stars.forEach(star => {
            if (parseInt(star.getAttribute('data-value')) <= currentRating) {
                star.classList.add('active');
            } else {
                star.classList.remove('active');
            }
        });
    }

    function resetFeedback() {
        currentRating = 0;
        updateStars();
        feedbackComment.value = '';
        feedbackMsg.classList.add('hidden');
        submitFeedbackBtn.disabled = false;
    }

    submitFeedbackBtn.addEventListener('click', async () => {
        if (!currentEntryId || currentRating === 0) {
            alert('Please select a star rating.');
            return;
        }

        submitFeedbackBtn.disabled = true;

        try {
            const response = await fetch(`/api/feedback/${currentEntryId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    rating: currentRating,
                    comment: feedbackComment.value
                })
            });

            if (response.ok) {
                feedbackMsg.classList.remove('hidden');
            }
        } catch (error) {
            console.error('Error submitting feedback:', error);
            submitFeedbackBtn.disabled = false;
        }
    });

    // Gallery functionality
    async function loadGallery() {
        try {
            const response = await fetch('/api/images');
            if (!response.ok) return;
            const data = await response.json();
            
            galleryGrid.innerHTML = '';
            
            data.forEach(item => {
                const div = document.createElement('div');
                div.className = 'gallery-item';
                div.innerHTML = `
                    <img src="${item.imageUrl}" alt="${item.category}">
                    <div class="gallery-item-info">
                        <h4>${item.category}</h4>
                        <p>${item.descriptive}</p>
                    </div>
                `;
                div.addEventListener('click', () => {
                    // Quick way to load past results into the main view
                    imagePreview.src = item.imageUrl;
                    currentFile = null; // Prevent re-upload
                    dropZone.style.display = 'none';
                    previewContainer.classList.remove('hidden');
                    generateBtn.disabled = true; // Disable generate for past items
                    displayResults(item);
                });
                galleryGrid.appendChild(div);
            });

        } catch (error) {
            console.error('Error loading gallery:', error);
        }
    }
});
