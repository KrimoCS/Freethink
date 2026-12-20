CREATE TABLE `profiles` (
	`key` text PRIMARY KEY NOT NULL,
	`salt` text NOT NULL,
	`nonce` text NOT NULL,
	`sealed` text NOT NULL,
	`version` integer NOT NULL
);
