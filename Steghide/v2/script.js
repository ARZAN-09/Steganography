// DOM Elements Setup
const encodeFileInput = document.getElementById('encode-file');
const secretMessageInput = document.getElementById('secret-message');
const btnEncode = document.getElementById('btn-encode');
const outputImage = document.getElementById('output-image');
const downloadLink = document.getElementById('download-link');

const decodeFileInput = document.getElementById('decode-file');
const btnDecode = document.getElementById('btn-decode');
const decodedMessageOutput = document.getElementById('decoded-message');

const canvas = document.getElementById('processing-canvas');
const ctx = canvas.getContext('2d');

/**
 * Helper: Convert text string into an 8-bit binary string stream
 * Example: 'A' -> unicode 65 -> binary '01000001'
 */
function textToBinary(text) {
    let binaryStream = "";
    for (let i = 0; i < text.length; i++) {
        let bin = text.charCodeAt(i).toString(2);
        // Pad left with 0s to ensure it's a full 8-bit byte chunk
        binaryStream += bin.padStart(8, '0');
    }
    return binaryStream;
}

/**
 * Helper: Convert binary string stream back to text characters
 * Example: '01000001' -> integer 65 -> Character 'A'
 */
function binaryToText(binaryStream) {
    let text = "";
    for (let i = 0; i < binaryStream.length; i += 8) {
        let byte = binaryStream.substr(i, 8);
        if (byte.length === 8) {
            text += String.fromCharCode(parseInt(byte, 2));
        }
    }
    return text;
}

// ==================== ENCODING LOGIC ====================
btnEncode.addEventListener('click', () => {
    const file = encodeFileInput.files[0];
    const message = secretMessageInput.value;

    if (!file) {
        alert("Please select an original image first!");
        return;
    }
    if (!message) {
        alert("Please write a secret message to embed!");
        return;
    }

    // Append a custom Null-terminator character (\0) to signal the end of message during decoding
    const fullMessage = message + '\0';
    const binaryMessage = textToBinary(fullMessage);

    const img = new Image();
    img.src = URL.createObjectURL(file);

    img.onload = function() {
        // Resize the hidden canvas to match the uploaded image perfectly
        canvas.width = img.width;
        canvas.height = img.height;
        
        // Draw image on canvas to extract pixel data
        ctx.drawImage(img, 0, 0);
        
        // Get the RGBA pixel array (values ranging from 0-255)
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data; // Flat array: [R1, G1, B1, A1, R2, G2, B2, A2...]

        // --- STEP 1: NORMALIZATION ---
        // Force every single Red, Green, and Blue value in the entire image to be EVEN
        for (let i = 0; i < data.length; i += 4) {
            if (data[i] % 2 !== 0)     data[i]--;     // Red channel
            if (data[i+1] % 2 !== 0)   data[i+1]--;   // Green channel
            if (data[i+2] % 2 !== 0)   data[i+2]--;   // Blue channel
            // Index i+3 represents the Alpha (transparency) channel, which we leave untouched
        }

        // Check if the image has enough room to store our binary stream
        const totalAvailableChannels = (data.length / 4) * 3;
        if (binaryMessage.length > totalAvailableChannels) {
            alert("Error: The message is too long to fit into this image size!");
            return;
        }

        // --- STEP 2: ENCODING ---
        // Embed the binary message bits directly into the normalized channels
        let bitIndex = 0;
        for (let i = 0; i < data.length; i += 4) {
            if (bitIndex >= binaryMessage.length) break;

            // Channel 1: Red
            if (bitIndex < binaryMessage.length) {
                if (binaryMessage[bitIndex] === '1') data[i] += 1; // Flip to odd
                bitIndex++;
            }
            // Channel 2: Green
            if (bitIndex < binaryMessage.length) {
                if (binaryMessage[bitIndex] === '1') data[i+1] += 1; // Flip to odd
                bitIndex++;
            }
            // Channel 3: Blue
            if (bitIndex < binaryMessage.length) {
                if (binaryMessage[bitIndex] === '1') data[i+2] += 1; // Flip to odd
                bitIndex++;
            }
        }

        // Write the updated pixel array back to the canvas context
        ctx.putImageData(imgData, 0, 0);

        // Export canvas data to an <img> element source as a lossless PNG format
        const dataUrl = canvas.toDataURL('image/png');
        outputImage.src = dataUrl;
        outputImage.style.display = 'block';

        // Configure the download link wrapper
        downloadLink.href = dataUrl;
        downloadLink.style.display = 'block';
    };
});

// ==================== DECODING LOGIC ====================
btnDecode.addEventListener('click', () => {
    const file = decodeFileInput.files[0];
    if (!file) {
        alert("Please upload an encoded stego-image to decode!");
        return;
    }

    const img = new Image();
    img.src = URL.createObjectURL(file);

    img.onload = function() {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;

        let binaryStream = "";
        let revealedText = "";

        // Read R, G, B channels sequentially across the pixel array
        for (let i = 0; i < data.length; i += 4) {
            // Check Red channel: odd means 1, even means 0
            binaryStream += (data[i] % 2 !== 0) ? '1' : '0';
            // Check Green channel
            binaryStream += (data[i+1] % 2 !== 0) ? '1' : '0';
            // Check Blue channel
            binaryStream += (data[i+2] % 2 !== 0) ? '1' : '0';

            // Check dynamically for our null terminator \0 so we don't parse empty pixels
            if (binaryStream.length >= 8) {
                revealedText = binaryToText(binaryStream);
                if (revealedText.includes('\0')) {
                    const cleanText = revealedText.split('\0')[0];
                    decodedMessageOutput.value = cleanText;
                    return; // Extraction complete!
                }
            }
        }

        decodedMessageOutput.value = "No hidden message found, or structure is broken.";
    };
});

// ==================== DRAG AND DROP FUNCTIONALITY (COMMENTED OUT) ====================
/*
const dropZone = document.getElementById('drop-zone');

if (dropZone) {
    // Trigger file selection when clicking the dropzone
    dropZone.addEventListener('click', () => {
        encodeFileInput.click();
    });

    // Handle dragover visual feedback
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('drop-zone--over');
    });

    // Revert visual feedback when drag leaves
    ['dragleave', 'dragend'].forEach(type => {
        dropZone.addEventListener(type, () => {
            dropZone.classList.remove('drop-zone--over');
        });
    });

    // Process dropped files
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drop-zone--over');

        if (e.dataTransfer.files.length) {
            const droppedFile = e.dataTransfer.files[0];
            
            // Check if file is actually an image
            if (droppedFile.type.startsWith('image/')) {
                encodeFileInput.files = e.dataTransfer.files;
                
                // Optional: update dropzone text to show file name
                const dropZoneText = dropZone.querySelector('.drop-zone-text');
                if (dropZoneText) {
                    dropZoneText.textContent = `Selected: ${droppedFile.name}`;
                }
            } else {
                alert("Please drop a valid image file!");
            }
        }
    });

    // Update dropzone text if the native file picker is used instead
    encodeFileInput.addEventListener('change', () => {
        if (encodeFileInput.files.length) {
            const dropZoneText = dropZone.querySelector('.drop-zone-text');
            if (dropZoneText) {
                dropZoneText.textContent = `Selected: ${encodeFileInput.files[0].name}`;
            }
        }
    });
}
*/