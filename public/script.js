document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('shorten-form');
    const longUrlInput = document.getElementById('longUrl');
    const customUrlInput = document.getElementById('customUrl');
    const submitBtn = document.getElementById('submit-btn');
    const resultContainer = document.getElementById('result-container');
    const shortUrlLink = document.getElementById('short-url-link');
    const copyBtn = document.getElementById('copy-btn');
    const copyFeedback = document.getElementById('copy-feedback');
    const loader = document.getElementById('loader');

    // Input validation for enable/disable button
    longUrlInput.addEventListener('input', () => {
        if (longUrlInput.value.trim() !== '') {
            submitBtn.removeAttribute('disabled');
        } else {
            submitBtn.setAttribute('disabled', 'true');
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const longUrl = longUrlInput.value.trim();
        const customUrl = customUrlInput.value.trim();

        if (!longUrl) return;

        // UI Reset
        resultContainer.classList.add('hidden');
        loader.classList.remove('hidden');
        submitBtn.setAttribute('disabled', 'true');

        try {
            const response = await fetch('/api/shorten', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ longUrl, customUrl })
            });

            const data = await response.json();

            if (!response.ok) {
                // If backend returned an error, alert it
                alert(data.error || 'Got an error from server.');
                throw new Error(data.error || 'Server error');
            }

            // Success!
            const fullShortUrl = `${window.location.origin}/${data.shortUrl}`;
            
            shortUrlLink.href = fullShortUrl;
            shortUrlLink.textContent = fullShortUrl;
            
            // Show result
            resultContainer.classList.remove('hidden');
            
           
            customUrlInput.value = '';

        } catch (error) {
            console.error('Error during URL shortening:', error);
          
        } finally {
            loader.classList.add('hidden');
            submitBtn.removeAttribute('disabled');
        }
    });

    copyBtn.addEventListener('click', () => {
        const textToCopy = shortUrlLink.textContent;
        navigator.clipboard.writeText(textToCopy).then(() => {
            copyFeedback.classList.remove('hidden');
           
            copyFeedback.style.animation = 'none';
            copyFeedback.offsetHeight; /* trigger reflow */
            copyFeedback.style.animation = null;
            
            setTimeout(() => {
                copyFeedback.classList.add('hidden');
            }, 3000);
        }).catch(err => {
            console.error('Could not copy text: ', err);
            alert('Failed to copy to clipboard.');
        });
    });
});
