/* global responsiveThemeFeedback */
( function () {
	'use strict';

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', init );
	} else {
		init();
	}

	function init() {
		var cfg = window.responsiveThemeFeedback;
		var root = document.getElementById( 'rtf-root' );
		if ( ! cfg || ! root ) {
			return;
		}

		var isNotice = root.getAttribute( 'data-rtf-mode' ) === 'notice';
		var form = root.querySelector( '#rtf-form' );
		var answer = root.querySelector( '#rtf-answer' );
		var continueBtn = root.querySelector( '[data-rtf-continue]' );
		var skipBtn = root.querySelector( '[data-rtf-skip]' );
		var yesBtn = root.querySelector( '[data-rtf-yes]' );
		var noBtn = root.querySelector( '[data-rtf-no]' );
		var emailInput = root.querySelector( '#rtf-email' );
		var emailError = root.querySelector( '.rtf-error' );
		var step1 = root.querySelector( '[data-rtf-step="1"]' );
		var step2 = root.querySelector( '[data-rtf-step="2"]' );
		var thanks = root.querySelector( '.rtf-thanks' );
		var dialog = root.querySelector( '.rtf-popup' );
		var closed = false;
		var sending = false;

		/**
		 * POST to admin-ajax. `extra` is an object of additional fields.
		 * Fails silently: errors are swallowed and never shown to the user.
		 */
		function post( type, extra ) {
			var data = new FormData( form );
			data.append( 'action', cfg.action );
			data.append( 'nonce', cfg.nonce );
			data.append( 'type', type );

			if ( extra ) {
				Object.keys( extra ).forEach( function ( key ) {
					data.append( key, extra[ key ] );
				} );
			}

			// The email address is only ever sent with "Yes, help me fix this".
			if ( ! extra || extra.help !== '1' ) {
				data.delete( 'email' );
			}

			return fetch( cfg.ajaxUrl, { method: 'POST', credentials: 'same-origin', body: data } ).catch( function () {} );
		}

		function close() {
			if ( closed ) {
				return;
			}
			closed = true;

			if ( isNotice ) {
				root.style.transition = 'opacity 200ms';
				root.style.opacity = '0';
				setTimeout( function () {
					if ( root.parentNode ) {
						root.parentNode.removeChild( root );
					}
				}, 200 );
				return;
			}

			root.classList.remove( 'is-open' );
			setTimeout( function () {
				root.hidden = true;
			}, 200 );
		}

		// FP-01: show on page load (the notice is already visible).
		if ( ! isNotice ) {
			root.hidden = false;
			requestAnimationFrame( function () {
				root.classList.add( 'is-open' );
			} );
		}

		// Empty input cannot be continued.
		answer.addEventListener( 'input', function () {
			continueBtn.disabled = answer.value.trim() === '';
		} );

		// Screen 1 -> screen 2. Nothing is sent yet.
		form.addEventListener( 'submit', function ( e ) {
			e.preventDefault();

			// Enter inside the email field must not pick Yes or No for the user.
			if ( ! step2.hidden ) {
				return;
			}

			if ( answer.value.trim() === '' ) {
				return;
			}

			step1.hidden = true;
			step2.hidden = false;

			if ( dialog ) {
				dialog.setAttribute( 'aria-describedby', 'rtf-subtext-2' );
			}

			emailInput.focus();
		} );

		// Screen 2: either button sends the feedback email.
		function finish( wantsHelp ) {
			if ( sending || closed ) {
				return;
			}

			var extra = { help: wantsHelp ? '1' : '0' };

			if ( wantsHelp ) {
				var value = emailInput.value.trim();

				// Only "Yes" captures the email, so only "Yes" needs a valid one.
				if ( value === '' || ! emailInput.checkValidity() ) {
					emailError.hidden = false;
					emailInput.setAttribute( 'aria-invalid', 'true' );
					emailInput.focus();
					return;
				}

				extra.email = value;
			}

			emailError.hidden = true;
			emailInput.removeAttribute( 'aria-invalid' );

			sending = true;
			yesBtn.disabled = true;
			noBtn.disabled = true;

			post( 'send', extra ).then( function () {
				// "No thanks": close quietly, no thank-you message.
				if ( ! wantsHelp ) {
					close();
					return;
				}

				form.hidden = true;
				thanks.hidden = false;
				setTimeout( close, cfg.dismissAfter || 3000 );
			} );
		}

		yesBtn.addEventListener( 'click', function () {
			finish( true );
		} );

		noBtn.addEventListener( 'click', function () {
			finish( false );
		} );

		emailInput.addEventListener( 'input', function () {
			emailError.hidden = true;
			emailInput.removeAttribute( 'aria-invalid' );
		} );

		function skip() {
			if ( closed || sending ) {
				return;
			}
			post( 'skip' );
			close();
		}

		skipBtn.addEventListener( 'click', skip );

		root.addEventListener( 'keydown', function ( e ) {
			if ( e.key === 'Escape' && ! form.hidden ) {
				skip();
			}
		} );

		if ( isNotice ) {
			root.addEventListener( 'click', function ( e ) {
				if ( e.target.closest && e.target.closest( '.notice-dismiss' ) ) {
					if ( ! form.hidden && ! sending ) {
						post( 'skip' );
					}
					closed = true; // WordPress removes the notice itself.
				}
			} );
		}
	}
} )();