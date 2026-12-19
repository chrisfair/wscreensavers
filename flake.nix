{
  description = "WScreenSavers - Native Wayland screensaver and live desktop wallpaper suite";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      supportedSystems = [
        "x86_64-linux"
        "aarch64-linux"
      ];
      forAllSystems = nixpkgs.lib.genAttrs supportedSystems;
      pkgsFor = system: import nixpkgs { inherit system; };

      version = "1.2.3";

      mkFrontend = pkgs:
        pkgs.buildNpmPackage {
          pname = "wscreensavers-frontend";
          inherit version;
          src = ./frontend;

          npmDepsHash = "sha256-cdpR/mxgldLRe7cBc0kEzbHix1gZR+WlSIcxFMrfLJI=";

          installPhase = ''
            runHook preInstall
            cp -r dist $out
            runHook postInstall
          '';
        };

      mkWScreenSavers = pkgs:
        let
          frontend = mkFrontend pkgs;
        in
        pkgs.buildGoModule {
          pname = "wscreensavers";
          inherit version;
          src = ./.;

          vendorHash = "sha256-FA+fdXwY/ZW1qRcK4gTDLWJeHgah4SZU04YBItSjFDQ=";

          subPackages = [ "." ];

          tags = [
            "gtk3"
            "desktop"
            "production"
            "webkit2_41"
          ];

          ldflags = [
            "-s"
            "-w"
          ];

          # Unit tests run in CI with full GTK/display tooling.
          doCheck = false;

          nativeBuildInputs = with pkgs; [
            pkg-config
            wrapGAppsHook3
          ];

          buildInputs = with pkgs; [
            gtk3
            webkitgtk_4_1
            gtk-layer-shell
            linux-pam
            wayland
            libx11
            glib-networking
          ];

          # Satisfy //go:embed all:frontend/dist during the go-modules FOD step,
          # and relax patch-level Go directive so nixpkgs's go_1_27 builds even
          # when it trails the latest Go point release by a few days.
          postPatch = ''
            substituteInPlace go.mod \
              --replace-quiet "go 1.27.5" "go 1.27.0"
            mkdir -p frontend/dist
            touch frontend/dist/.placeholder
          '';

          preBuild = ''
            rm -rf frontend/dist
            cp -r ${frontend} frontend/dist
          '';

          postInstall = ''
            install -Dm644 wscreensavers.desktop $out/share/applications/wscreensavers.desktop
            install -Dm644 wscreensavers.svg $out/share/icons/hicolor/scalable/apps/wscreensavers.svg
            install -Dm644 wscreensavers.1 $out/share/man/man1/wscreensavers.1
            install -Dm644 wscreensavers.service $out/lib/systemd/user/wscreensavers.service
            substituteInPlace $out/lib/systemd/user/wscreensavers.service \
              --replace-fail "ExecStart=wscreensavers --daemon" "ExecStart=$out/bin/wscreensavers --daemon"
            install -Dm644 nag $out/share/wscreensavers/nag
            mkdir -p $out/share/wscreensavers/noctalia-plugins/wscreensavers
            cp -r noctalia-plugin/wscreensavers/. $out/share/wscreensavers/noctalia-plugins/wscreensavers/
          '';

          meta = {
            description = "Native Wayland screensaver and live desktop wallpaper suite";
            homepage = "https://github.com/chrisfair/wscreensavers";
            changelog = "https://github.com/chrisfair/wscreensavers/releases/tag/v${version}";
            license = pkgs.lib.licenses.gpl3Plus;
            platforms = pkgs.lib.platforms.linux;
            mainProgram = "wscreensavers";
          };
        };
    in
    {
      packages = forAllSystems (system:
        let
          pkgs = pkgsFor system;
          frontend = mkFrontend pkgs;
          wscreensavers = mkWScreenSavers pkgs;
        in
        {
          default = wscreensavers;
          inherit wscreensavers frontend;
        }
      );

      apps = forAllSystems (system: {
        default = {
          type = "app";
          program = "${self.packages.${system}.default}/bin/wscreensavers";
        };
      });

      devShells = forAllSystems (system:
        let
          pkgs = pkgsFor system;
        in
        {
          default = pkgs.mkShell {
            inputsFrom = [ self.packages.${system}.default ];
            packages = with pkgs; [
              go
              nodejs
              gopls
              gotools
            ];
          };
        }
      );

      overlays.default = final: prev: {
        wscreensavers = self.packages.${final.stdenv.hostPlatform.system}.default;
      };

      nixosModules.default = { config, lib, pkgs, ... }: {
        options.services.wscreensavers = {
          enable = lib.mkEnableOption "WScreenSavers idle and live wallpaper daemon";
        };
        config = lib.mkIf config.services.wscreensavers.enable {
          environment.systemPackages = [
            self.packages.${pkgs.stdenv.hostPlatform.system}.default
          ];
          systemd.user.services.wscreensavers = {
            description = "WScreenSavers Wayland screensaver & wallpaper daemon";
            wantedBy = [ "graphical-session.target" ];
            partOf = [ "graphical-session.target" ];
            serviceConfig = {
              Environment = "WEBKIT_DISABLE_DMABUF_RENDERER=1";
              ExecStart = "${self.packages.${pkgs.stdenv.hostPlatform.system}.default}/bin/wscreensavers --daemon";
              Restart = "on-failure";
              RestartSec = "3s";
            };
          };
        };
      };

      homeManagerModules.default = { config, lib, pkgs, ... }: {
        options.services.wscreensavers = {
          enable = lib.mkEnableOption "WScreenSavers idle and live wallpaper daemon";
        };
        config = lib.mkIf config.services.wscreensavers.enable {
          home.packages = [
            self.packages.${pkgs.stdenv.hostPlatform.system}.default
          ];
          systemd.user.services.wscreensavers = {
            Unit = {
              Description = "WScreenSavers Wayland screensaver & wallpaper daemon";
              After = [ "graphical-session.target" ];
              PartOf = [ "graphical-session.target" ];
            };
            Service = {
              Environment = "WEBKIT_DISABLE_DMABUF_RENDERER=1";
              ExecStart = "${self.packages.${pkgs.stdenv.hostPlatform.system}.default}/bin/wscreensavers --daemon";
              Restart = "on-failure";
              RestartSec = "3s";
            };
            Install = {
              WantedBy = [ "graphical-session.target" ];
            };
          };
        };
      };
    };
}
