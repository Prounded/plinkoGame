const difficultyChoice = document.querySelectorAll('.difficultyChoice');
let totalShift;
let smallScreen = false;
const firstRowPin = 3;

let plinkoSize = 16;
const maxActiveBall = 100;
const gravity = 0.1;
const maxVelocity = 2.5;
const bounce = 0.5;
const startingXSpeed = 0;
const startingYSpeed = 1;
const minBounceCount = 1;
const leftChance = 50;
const rightChance = 50;
const xVelocity = 0.5;
const defaultMoney = 1000;

if (Number(window.innerWidth) <= 420) {
	plinkoSize = 8;
	smallScreen = true;
}

if (localStorage.getItem('userMoney') === null) {
	localStorage.setItem('userMoney', defaultMoney);
}
document.querySelector('.balanceDisplay').textContent = `$${Number(localStorage.getItem('userMoney')).toLocaleString()}`;

function createPlinkoBoard() { 
    for (let i = 0; i < plinkoSize; i++) {
		const rowDiv = document.createElement('div');
		rowDiv.classList.add('rowPinDiv');
		rowDiv.style.gap = `30px`;
		document.querySelector('.plinkoPinDiv').appendChild(rowDiv);
	}
    
    const rowPinDiv = document.querySelectorAll('.rowPinDiv');
    for (let i = 0; i < rowPinDiv.length; i++){
        rowPinDiv[i].style.height = (100 / rowPinDiv.length) + '%';
        for (let j = 0; j < firstRowPin + i; j++) { 
            const pin = document.createElement('div');
            pin.classList.add('pinDiv');
            rowPinDiv[i].appendChild(pin);
        }
    }    

    const mid = (plinkoSize + 1) / 2;
    for (let i = 0; i < plinkoSize + 1; i++) { 
        const multiplierDiv = document.createElement('div');
        multiplierDiv.classList.add('multiplier');
        multiplierDiv.setAttribute('data-mult', 0);

        const distance = (Math.abs(i - mid) / mid) + 0.05;
        const redColor = 255;
		const greenColor = Math.round(255 * (1 - distance));
        const blueColor = 0;
        multiplierDiv.style.backgroundColor = `rgb(${redColor}, ${greenColor}, ${blueColor})`;
        
        document.querySelector('.multiplierDiv').appendChild(multiplierDiv);
    }

	totalShift = (Number(document.querySelector('.pinDiv').getBoundingClientRect().width) + Number(document.querySelector('.rowPinDiv').style.gap.replace('px', ''))) / 2;

    createMultiplierValues();
}

createPlinkoBoard();

function createMultiplierValues() {
	const currentDifficulty = document.querySelector('.selectedDifficulty').getAttribute('data-difficulty');

	let houseEdgePercent = 5.0;
	const decimals = 1;
	const minMultCap = 0.1;
	const maxMultCap = 999;

	let difficultyPreset = {
		easy: {min: 1.5, max: 120, power: 7.0, lossWidth: 1},
		medium: {min: 1, max: 250, power: 10.0, lossWidth: 1},
		hard: {min: 0.2, max: 500, power: 13.0, lossWidth: 1},
	};

	if (smallScreen) {
		difficultyPreset = {
			easy: {min: 1.2, max: 120, power: 7.0, lossWidth: 1},
			medium: {min: 1, max: 250, power: 8.0, lossWidth: 1},
			hard: {min: 1, max: 500, power: 8.0, lossWidth: 1},
		};
	}

	function generatePlinkoReference({slots, min, max, power, houseEdge, lossWidth}) {
		const mid = Math.floor(slots / 2);
		const arr = new Array(slots);
		const distValues = {};
		const usedValues = new Set();

		const distanceOffsets = {};
		let maxBase = 0;

		for (let i = 0; i < slots; i++) {
			const dist = Math.abs(i - mid);
			const t = dist / mid;

			let curve = Math.pow(t, power);
			let base;

			if (dist <= lossWidth) {
				const lossProgress = dist / lossWidth;
				base = min * (1 - lossProgress) + min * 1.4 * lossProgress;
			} else {
				base = min + (max - min) * curve;
			}

			if (!distValues[dist]) {
				if (!distanceOffsets[dist]) {
					let offset = dist * 0.05 + dist * dist * 0.002;
					let uniqueBase = base + offset;
					let attempts = 0;
					while (usedValues.has(uniqueBase.toFixed(decimals)) && attempts < 50 && uniqueBase > maxBase + 5) {
						uniqueBase += 0.05 * (attempts % 2 ? 1 : -1);
						attempts++;
					}
					maxBase = uniqueBase;
					uniqueBase = Math.max(minMultCap, Math.min(maxMultCap, uniqueBase));
					distanceOffsets[dist] = uniqueBase;
					distValues[dist] = uniqueBase;
					usedValues.add(uniqueBase.toFixed(decimals));
				}

				base = distValues[dist];
			} else {
				base = distValues[dist];
			}

			base *= 1 - houseEdge;
			arr[i] = Number(base.toFixed(decimals));
		}

		const center = arr[mid];
		const leftEdge = arr[0];
		const rightEdge = arr[arr.length - 1];

		if (!(center < leftEdge && center < rightEdge)) {
			let newCenter = Math.min(leftEdge, rightEdge) * 0.4;

			while (usedValues.has(newCenter.toFixed(decimals))) {
				newCenter -= 0.05;
			}

			newCenter = Math.max(minMultCap, newCenter);
			distValues[0] = newCenter;
			usedValues.delete(Number(arr[mid]).toFixed(decimals));
			usedValues.add(newCenter.toFixed(decimals));
			arr[mid] = Number(newCenter.toFixed(decimals));
		}

		return arr;
	}

	const preset = difficultyPreset[currentDifficulty] || difficultyPreset.hard;

	const referenceBase = generatePlinkoReference({
		slots: plinkoSize + 1,
		min: preset.min,
		max: preset.max,
		power: preset.power,
		houseEdge: houseEdgePercent / 100,
		lossWidth: preset.lossWidth,
	});

	function comb(n, k) {
		if (k < 0 || k > n) return 0;
		k = Math.min(k, n - k);
		let numer = 1,
			denom = 1;
		for (let i = 1; i <= k; i++) {
			numer *= n - (k - i);
			denom *= i;
		}
		return numer / denom;
	}

	function binomialProbabilities(levels) {
		const s = levels + 1;
		const out = [];
		let sum = 0;
		for (let i = 0; i < s; i++) {
			const p = comb(levels, i) / Math.pow(2, levels);
			out.push(p);
			sum += p;
		}
		return out.map((p) => p / sum);
	}

	const probs = binomialProbabilities(plinkoSize);

	function scaleToEV(mults, probs, targetEV) {
		let ev = 0;
		for (let i = 0; i < mults.length; i++) ev += mults[i] * probs[i];

		const scale = targetEV / ev;
		let lastValue;
		let currentIndex = 0;
		let listMult = [];
		const calculationDifference = Number(scale * 0.2);
		let maximum = 0;
		
		return mults.map((m) => {
			const mid = Math.ceil((plinkoSize + 1) / 2);

			let v = m * scale;
			if (v < 0.1) v = 0.1;
			if (currentIndex === 0) {
				maximum = v;
			}

			if (currentIndex < mid) {
				if (lastValue == v.toFixed(decimals)) {
					v = maximum - calculationDifference;
				} else if (v > maximum) {
					v = maximum - calculationDifference;
					if (v < 0.1) v = 0.1;
				}
				listMult.push(v);
				maximum = v.toFixed(decimals);
				lastValue = v.toFixed(decimals);	
			}
			else {
				if ((currentIndex - mid) < 1) {
					listMult = listMult.reverse();
					console.log(currentIndex - mid);
				}
				if (plinkoSize % 2 === 0) {
					v = listMult[currentIndex - mid + 1];
				}
				else {
					v = listMult[currentIndex - mid];
					
				}
			}
			currentIndex++;
			return Number(v.toFixed(decimals));
		});
	}

	const finalMultipliers = scaleToEV(referenceBase, probs, 1 - houseEdgePercent / 100);

	const multiplier = document.querySelectorAll('.multiplier');
	for (let i = 0; i < finalMultipliers.length; i++) {
		const textMult = `${finalMultipliers[i]}x`;
		multiplier[i].setAttribute('data-mult', finalMultipliers[i]);
		multiplier[i].textContent = finalMultipliers[i] + 'x';
		const minusFont = textMult.length > 3 ? textMult.length - 3 : 0;
		multiplier[i].style.fontSize = `calc(13px - ${minusFont}px)`;
		if (smallScreen) {
			multiplier[i].style.fontSize = `calc(11px - ${minusFont}px)`;
		}
	}
}

for (let i = 0; i < difficultyChoice.length; i++){
    difficultyChoice[i].addEventListener('click', setDifficulty);
}

function setDifficulty() { 
	const allBallActive = document.querySelectorAll('.activeBall');
	
	if (allBallActive.length === 0) {	
		document.querySelector('.difficultyChoiceDiv').querySelector('.selectedDifficulty').classList.remove('selectedDifficulty');
		this.classList.add('selectedDifficulty');
		createMultiplierValues();
	}
}

const ballStartPoint = document.querySelector('.ballStartPoint');

const getCurrentWidth = Number(window.innerWidth);

const getMaxWidth = screen.width;
const getMaxHeight = Number(document.documentElement.clientHeight);

ballStartPoint.style.left = `${
	getCurrentWidth * ((22 + 78 / 2) / 100) - Number(document.querySelector('.pinDiv').getBoundingClientRect().width)
	}px`;
ballStartPoint.style.top = `3%`;

if (smallScreen) {
	ballStartPoint.style.left = `${
		(window.innerWidth / 2) - 7
	}px`;
}

let lastWidth = Number(window.innerWidth);
function adjustPosition() {
	let currentHeight = Number(window.innerHeight);
	if (lastWidth !== Number(window.innerWidth) || getMaxWidth !== getCurrentWidth) {
		lastWidth = Number(window.innerWidth);
		ballStartPoint.style.left = `${
			lastWidth * ((22 + 78 / 2) / 100) -
			Number(document.querySelector('.pinDiv').getBoundingClientRect().width)
		}px`;
		
		document.querySelector('.placeBet').style.backgroundColor = '#c51919ff';

		const activeBall = document.querySelectorAll('.activeBall');
		for (let i = 0; i < activeBall.length; i++){
			document.body.removeChild(activeBall[i]);
		}
		document.querySelector('.placeBet').setAttribute('data-state', 'disable');
	}
	else if (currentHeight !== getMaxHeight) {
		document.querySelector('.placeBet').style.backgroundColor = '#c51919ff';
		const activeBall = document.querySelectorAll('.activeBall');
		for (let i = 0; i < activeBall.length; i++) {
			document.body.removeChild(activeBall[i]);
		}
		document.querySelector('.placeBet').setAttribute('data-state', 'disable');
	} else {
		document.querySelector('.placeBet').style.backgroundColor = '#3cb371';
		document.querySelector('.placeBet').setAttribute('data-state', 'active');
	}
	requestAnimationFrame(adjustPosition);
}

function generateBall() {
	const allBallActive = document.querySelectorAll('.activeBall');
	let conditionCorrect = false;
	const currentMoney = Number(localStorage.getItem('userMoney'));
	const currentBet = Number(document.querySelector('.inputBet').value.replaceAll(',', '').replaceAll('.', '')); 
	if (this.getAttribute('data-state') !== 'active') {
		document.querySelector('.errorAlert').textContent = 'Maximize your window size!';
		document.querySelector('.errorAlert').style.opacity = '1';
		setTimeout(() => {
			document.querySelector('.errorAlert').style.opacity = '0';
		}, 3000);
	}
	else {
		if (currentBet > 0) {
			if (currentMoney - currentBet < 0) {
				document.querySelector('.errorAlert').textContent = 'Balance not enough!';
				document.querySelector('.errorAlert').style.opacity = '1';
				setTimeout(() => {
					document.querySelector('.errorAlert').style.opacity = '0';
				}, 3000);
			} else {
				conditionCorrect = true;
				const reducedMoney = currentMoney - currentBet;
				localStorage.setItem('userMoney', reducedMoney);
				document.querySelector('.balanceDisplay').textContent = `$${reducedMoney.toLocaleString()}`;
			}
		} else {
			document.querySelector('.errorAlert').textContent = 'Input error, numbers only!';
			document.querySelector('.errorAlert').style.opacity = '1';
			setTimeout(() => {
				document.querySelector('.errorAlert').style.opacity = '0';
			}, 3000);
		}	
	}
	if (this.getAttribute('data-state') === 'active' && allBallActive.length < maxActiveBall && conditionCorrect) {
		const newBall = document.createElement('div');
		newBall.classList.add('activeBall');
		const startingPlace = document.querySelector('.ballStartPoint');

		newBall.style.left = startingPlace.style.left;
		newBall.style.top = startingPlace.style.top;
		newBall.setAttribute('bounceCount', 0);
		newBall.setAttribute('currentVelocityY', startingYSpeed);
		newBall.setAttribute('currentVelocityX', startingXSpeed);
		newBall.setAttribute('ballShift', 0);
		newBall.setAttribute('ballValue', currentBet);

		document.body.appendChild(newBall);
	}
}

function moveBall() {
	const allBallActive = document.querySelectorAll('.activeBall');
	const allPinDiv = document.querySelectorAll('.pinDiv');
	
	for (let i = 0; i < allBallActive.length; i++){
		let collide = false;
		const multiplier = document.querySelectorAll('.multiplier');
		const multiplierDetail = multiplier[0].getBoundingClientRect();
		const currentBall = allBallActive[i];
		const currentBallDetail = currentBall.getBoundingClientRect();
		let currentXSpeed = Number(currentBall.getAttribute('currentVelocityX'));
		let currentYSpeed = Number(currentBall.getAttribute('currentVelocityY'));
		for (let j = 0; j < allPinDiv.length; j++) {
			const currentPin = allPinDiv[j];
			const currentPinDetail = currentPin.getBoundingClientRect();

			// Center dan radius lingkaran
			const circle = {
				x: currentBallDetail.left + currentBallDetail.width / 2,
				y: currentBallDetail.top + currentBallDetail.height / 2,
				radius: currentBallDetail.width / 2, // asumsikan ball bulat sempurna
			};

			// Titik terdekat di persegi
			const closestX = Math.max(currentPinDetail.left, Math.min(circle.x, currentPinDetail.right));
			const closestY = Math.max(currentPinDetail.top, Math.min(circle.y, currentPinDetail.bottom));

			// Hitung jarak
			const distanceX = circle.x - closestX;
			const distanceY = circle.y - closestY;
			const distanceSquared = distanceX * distanceX + distanceY * distanceY;

			const collided = distanceSquared < circle.radius * circle.radius;

			if (collided) {
				collide = true;
			}
		}
		

		const currentShift = Number(currentBall.getAttribute('ballShift'));
		if (!collide) {
			if ((currentYSpeed + gravity) <= maxVelocity) {
				currentYSpeed += gravity;
				currentBall.setAttribute('currentVelocityY', currentYSpeed);
			}
			currentBall.style.top = `${currentBallDetail.top + currentYSpeed}px`;
		}
		else {
			if (currentYSpeed >= 0) {
				const currentBounce = Number(currentBall.getAttribute('bounceCount')) + 1;
				currentBall.setAttribute('bounceCount', currentBounce);
				currentYSpeed = (currentYSpeed * -1) * bounce;

				if (currentBounce >= minBounceCount && currentXSpeed === 0 && currentShift === 0) {
					currentXSpeed = xVelocity;
					const direction = Math.floor(Math.random() * ((leftChance + rightChance) + 1));
					if (direction <= leftChance) {
						currentXSpeed *= -1;
					}
				}
			}
			currentBall.setAttribute('currentVelocityY', currentYSpeed);
			
			currentBall.style.top = `${currentBallDetail.top + currentYSpeed}px`;
		}
		
		if (currentShift + Math.abs(currentXSpeed) > totalShift) {
			currentXSpeed = totalShift - currentShift;
		}
		currentBall.style.left = `${currentBallDetail.left + currentXSpeed}px`;
		currentBall.setAttribute('ballShift', Math.abs(currentShift) + Math.abs(currentXSpeed));

		if (Number(Math.abs(currentShift) + currentXSpeed) >= totalShift) {
			currentBall.setAttribute('ballShift', 0);
			currentXSpeed = 0;
		}

		currentBall.setAttribute('currentVelocityX', currentXSpeed);

		if (multiplierDetail.top <= currentBallDetail.bottom) {
			for (let k = 0; k < multiplier.length; k++){
				const currentMultiplier = multiplier[k];
				const currentMultiplierDetail = currentMultiplier.getBoundingClientRect();
				if (currentMultiplierDetail.left <= currentBallDetail.x && currentMultiplierDetail.right >= currentBallDetail.x) {
					const userMoney = Number(localStorage.getItem('userMoney'));
					const winValue = Math.round(Number(currentBall.getAttribute('ballValue')) * Number(currentMultiplier.getAttribute('data-mult')));
					const currentMoney = userMoney + winValue;

					document.querySelector('.balanceDisplay').textContent = `$${currentMoney.toLocaleString()}`;
					localStorage.setItem('userMoney', currentMoney);

					if (!currentMultiplier.classList.contains('boundedMult')) {
						const animationDuration = 500;
						currentMultiplier.classList.add('bouncedMult');
						currentMultiplier.style.animation = `${animationDuration}ms bounce`;
						setTimeout(() => {
							currentMultiplier.classList.remove('bouncedMult');
							currentMultiplier.style.animation = '';
						}, animationDuration)
					}
				}
			}
			document.body.removeChild(currentBall);
		}
		
	}
	requestAnimationFrame(moveBall);
}

const changeInputButton = document.querySelectorAll('.changeInputButton');
for (let i = 0; i < changeInputButton.length; i++){
	changeInputButton[i].addEventListener('click', changeInputUser);
}

function changeInputUser() {
	const value = Number(this.getAttribute('data-inputValue'));
	const currentUserInput = document.querySelector('.inputBet');
	const currentValue = Number(currentUserInput.value);
	if (value === 0.5 && currentValue > 0) {
		currentUserInput.value = Math.round(currentValue / 2);
	}
	else if (value === 2 && currentValue > 0) {
		currentUserInput.value = currentValue * 2;
	}
}

document.querySelector('.placeBet').addEventListener('click', generateBall);
document.querySelector('.maxBallDisplay').textContent = `${maxActiveBall} ball max`;

document.querySelector('.resetGame').addEventListener('click', () => {
	localStorage.setItem('userMoney', defaultMoney);
	document.querySelector('.balanceDisplay').textContent = `$${Number(localStorage.getItem('userMoney')).toLocaleString()}`;
});

requestAnimationFrame(adjustPosition);
requestAnimationFrame(moveBall);
