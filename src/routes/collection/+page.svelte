<script>
	import ozerofront from '#lib/images/o-zero2w-front-optimized.webp';
	import ozeroangle from '#lib/images/o-zero2w-angled-optimized.webp';
	import orangelogo from '#lib/images/orange-logo-optimized.webp';
	import rpihero from '#lib/images/raspberry-zero2-hero.webp';
	import rpicloseup from '#lib/images/raspberry-zero2-close-up.webp';
	import { scrollAnimation } from '#lib/actions/scrollAnimation.js';
	import { fromAction } from 'svelte/attachments';
</script>

<div class="container-xxl">
	<div class="row justify-content-center mt-4">
		<div class="col text-center">
			<h1 class="h1 title mt-4 mb-4" {@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up' }))}>
				The Collection of Pi:
			</h1>
		</div>
	</div>

	<div class="row mt-4" {@attach fromAction(scrollAnimation, () => ({ animation: 'fade-up' }))}>
		<!-- Raspberry Pi Zero 2W Info-->
		<div class="col-12 col-md-7 bg-black bg-opacity-50 p-4 pb-2 rounded-5 raspberry">
			<div class="row">
				<div class="col-12">
					<h2 class="h4"><i class="fa-brands fa-raspberry-pi" aria-hidden="true"></i> Raspberry Pi Zero 2W</h2>
					<p class="text-start mb-1">
						Deployment: <span class="text-primary-emphasis">25/12/2021</span> - Status:
						<span class="text-warning-emphasis">Retired</span>
					</p>
					<p class="text-start text-light opacity-50">[Replaced by Orange Pi]</p>
					<hr />
					<p>
						Always loved <b>Raspberry Pi</b> as an efficient, low power, little Linux Server. However, this one specifically
						comes with some limitations:
					</p>
					<ul>
						<li class="text-danger">512MB RAM</li>
						<li class="text-success-emphasis">4-Core 64Bit ARM CPU</li>
						<li class="text-warning-emphasis">Slow 2.4GHz WiFi</li>
						<li class="text-warning-emphasis">Bluetooth 4.2</li>
						<li>1x Micro-USB 2.0</li>
						<li>1x Mini HDMI</li>
						<li>1x Power Micro USB</li>
						<li>1x CSI Camera Connector</li>
						<li>1x GPIO 40-pin</li>
					</ul>
					<p>
						Despite its very limited amount of RAM and the very slow WiFi (less than 40mbps), it served me well for many
						years, even if with some hiccups:
					</p>
					<ul>
						<li class="text-success-emphasis">Terminal-Only, no desktop for my usage</li>
						<li class="text-warning-emphasis">
							Always Swapping <span class="text-danger"
								>(killed a 128GB Samsung EVO Plus Micro SD, luckily under warranty)</span
							>
						</li>
						<li class="text-warning-emphasis">Slow WiFi</li>
						<li class="text-warning">Kept freezing and required a reboot (Pull the plug)</li>
					</ul>
					<hr />
					<h3 class="h5">Usage:</h3>
					<ul>
						<li>Docker Containers</li>
						<li>Background Tasks (Passive Income)</li>
						<li>
							Many experiments and emulators (Even learned about binfmt, and could even run AMD64 programs thanks to
							that!)
						</li>
						<li>Little Webserver (APACHE)</li>
					</ul>
					<hr />
					<h3 class="h5">Retired:</h3>
					<ul>
						<li>December 2023</li>
					</ul>
					<hr />
					<h3 class="h5">Replaced by:</h3>
					<ul>
						<li>Orange Pi Zero 2W 4GB</li>
					</ul>
					<hr />
					<h3 class="h5">Price (Time of buy):</h3>
					<ul>
						<li class="text-success-emphasis">23€ including shipping fees</li>
					</ul>
				</div>
			</div>
		</div>
		<!-- Raspberry Pi Zero 2W Images-->
		<div class="col-12 col-md-5 pt-5">
			<p class="text-center mt-md-5 opacity-25">
				<i class="fa-brands fa-raspberry-pi fa-10x text-light" aria-hidden="true"></i>
			</p>
			<img
				src={rpihero}
				class="img-fluid rounded-5 mt-md-5 mx-auto d-block"
				alt="Raspberry Pi Zero 2W board"
				width="1500"
				height="1000"
				loading="lazy"
				decoding="async"
			/>
			<img
				src={rpicloseup}
				class="img-fluid rounded-5 mt-md-5 mx-auto d-block"
				alt="Raspberry Pi Zero 2W close-up"
				width="1000"
				height="490"
				loading="lazy"
				decoding="async"
			/>
		</div>

		<div class="col-12 mt-5 mb-5">
			<hr />
		</div>

		<!-- Orange pi zero 2W Images -->
		<div class="col-12 col-md-5 pt-5 pb-4">
			<img
				src={orangelogo}
				class="img-fluid rounded-5 mt-md-5 mx-auto d-block"
				alt="Orange Pi logo"
				width="158"
				height="188"
				loading="lazy"
				decoding="async"
			/>
			<img
				src={ozeroangle}
				class="img-fluid rounded-5 mt-3 mt-md-5 mx-auto d-block"
				alt="Orange Pi Zero 2W angled view"
				width="492"
				height="409"
				loading="lazy"
				decoding="async"
			/>
			<img
				src={ozerofront}
				class="img-fluid rounded-5 mt-4 mt-md-5 mx-auto d-block"
				alt="Orange Pi Zero 2W front view"
				width="984"
				height="470"
				loading="lazy"
				decoding="async"
			/>
		</div>
		<!-- Orange Pi Zero 2W Info -->
		<div class="col-12 col-md-7 bg-black bg-opacity-50 p-4 pb-2 rounded-5 orange">
			<div class="row">
				<div class="col-12">
					<h2 class="h4">Orange Pi Zero 2W 4GB</h2>
					<p class="text-start mb-1">
						Deployment: <span class="text-primary-emphasis">01/12/2023</span> - Status:
						<span class="text-success-emphasis">Operational</span>
					</p>
					<hr />
					<p>
						Intrigued by the specs and deal (28$) this alternative Raspberry Pi Zero 2W like clone got into my hands.
						Since then, I loved it!
					</p>
					<ul>
						<li class="text-success-emphasis">4GB RAM</li>
						<li class="text-success-emphasis">4-Core 64Bit ARM CPU</li>
						<li class="text-success-emphasis">2.4/5GHz WiFi 5</li>
						<li class="text-success-emphasis">Bluetooth 5.0 BLE Support</li>
						<li>1x USB-C 2.0</li>
						<li>1x Mini HDMI</li>
						<li>1x Power USB-C</li>
						<li>1x CSI Camera Connector</li>
						<li>1x GPIO 40-pin</li>
					</ul>
					<p>
						Despite its small price and sizes, those 4GB of LPDDR4 RAM are great, and the WiFi module, handles easily
						100mbps. However, it had some problems initially:
					</p>
					<ul>
						<li class="text-warning-emphasis">
							Not clear enough initial connection setup (All guides mentioned to use an ethernet dongle, which I didn't
							have, but in the Ubuntu ISO image there was an hidden first_run config file which allowed after editing to
							enable and connect to WiFi automatically
						</li>
						<li class="text-warning-emphasis">
							Default <b><u>apt</u></b> Huawei Repositories (Thankfully you can change them through Linux configs back to
							ports.ubuntu.com and it works just fine)
						</li>
					</ul>
					<hr />
					<h3 class="h5">Usage:</h3>
					<ul>
						<li>Even more Docker Containers</li>
						<li>Background Tasks (Passive Income)</li>
						<li>Many experiments and emulators (Still using binfmt, and can run AMD64 programs thanks to that)</li>
						<li>Little Webserver (APACHE)</li>
					</ul>
					<hr />
					<h3 class="h5">Price (Time of buy):</h3>
					<ul>
						<li class="text-success-emphasis">About 27€ including shipping fees after change</li>
					</ul>
				</div>
			</div>
		</div>
	</div>
</div>

<style>
	.h1.title {
		color: var(--ink);
		text-align: center;
		font-size: 2.5em;
	}

	.rounded-5 {
		border-radius: var(--radius-card) !important;
	}

	/* Raspberry Pi */
	.bg-black.bg-opacity-50.p-4.pb-2.rounded-5.raspberry {
		position: relative;
		overflow: hidden;
		background: var(--surface) !important;
		border: 1px solid var(--azure-line);
	}

	/* Orange Pi */
	.bg-black.bg-opacity-50.p-4.pb-2.rounded-5.orange {
		position: relative;
		overflow: hidden;
		background: var(--surface) !important;
		border: 1px solid var(--line);
	}
</style>
