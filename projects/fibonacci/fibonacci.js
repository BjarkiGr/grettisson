// Fibonacci Generator
//
// Computes Fibonacci numbers exactly with BigInt: regular JavaScript numbers
// lose precision past fib(78), so BigInt keeps every result correct.

const MAX_N = 10000;

// Returns fib(n) as a BigInt. Iterative, O(n) additions.
function fib(n) {
  let a = 0n;
  let b = 1n;
  for (let i = 0; i < n; i++) {
    const next = a + b;
    a = b;
    b = next;
  }
  return a;
}

document.addEventListener('DOMContentLoaded', function () {
  const form = document.getElementById('fibForm');
  const fibNumberInput = document.getElementById('fibNumber');
  const fibResult = document.getElementById('calculatedFib');
  const displayElement = document.getElementById('displayNumbers');

  function showError(message) {
    fibResult.textContent = message;
    fibResult.classList.add('result--error');
    displayElement.textContent = '';
  }

  function showResult(message) {
    fibResult.textContent = message;
    fibResult.classList.remove('result--error');
  }

  // A form submit also fires when Enter is pressed inside the input.
  form.addEventListener('submit', function (event) {
    event.preventDefault();

    const raw = fibNumberInput.value.trim();

    // Only plain non-negative whole numbers are accepted
    // (rejects "3.7", "1e3", "-5", "abc" and empty input).
    if (!/^\d+$/.test(raw)) {
      showError('Please enter a non-negative whole number.');
      return;
    }

    const n = Number(raw);
    if (n > MAX_N) {
      showError(`Please enter a number between 0 and ${MAX_N.toLocaleString('en-US')}.`);
      return;
    }

    const resultText = fib(n).toString();
    showResult(`Fibonacci(${n}) = ${resultText} (${resultText.length} digits)`);

    // Sequence preview: the whole sequence for small n,
    // otherwise the first five ... last three terms.
    let preview;
    if (n <= 10) {
      const sequence = [];
      for (let i = 0; i <= n; i++) {
        sequence.push(fib(i).toString());
      }
      preview = sequence.join(', ');
    } else {
      const firstFive = [0, 1, 2, 3, 4].map((i) => fib(i).toString()).join(', ');
      const lastThree = [n - 2, n - 1, n].map((i) => fib(i).toString()).join(', ');
      preview = `${firstFive} ... ${lastThree}`;
    }
    displayElement.textContent = preview;
  });
});
