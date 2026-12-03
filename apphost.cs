#:package Aspire.Hosting.AppHost@17.0.0
#:package Aspire.Hosting.Docker@17.0.0
#:package Aspire.Hosting.JavaScript@17.0.0
#:package Aspire.Hosting.Python@17.0.0
#:package Aspire.Hosting.Yarp@17.0.0

using Aspire.Hosting;
using Aspire.Hosting.ApplicationModel;
using Aspire.Hosting.Yarp.Transforms;
using Microsoft.Extensions.Hosting;

var builder = DistributedApplication.CreateBuilder(args);
builder.AddDockerComposeEnvironment("compose");

var windowsVM = builder
    .AddDockerfileBuilder(
        "windows",
        "./windows",
        callback =>
        {
            callback
                .Builder.From("docker.io/dockurr/windows")
                .Run(
                    "apt-get update && apt-get install -y bind9-dnsutils clamav clamav-daemon && mkdir -p /var/run/clamav /var/lib/clamav && chown -R clamav:clamav /var/run/clamav /var/lib/clamav && pip3 install --break-system-packages --no-cache-dir mitmproxy"
                )
                .WorkDir("/run")
                .Entrypoint(["sh", "./runner.sh"]);
        }
    )
    .WithHttpEndpoint(port: 8006, targetPort: 8006)
    .WithEndpoint(port: 3389, targetPort: 3389, isExternal: true, name: "rdp")
    .PublishAsDockerComposeService(
        (_, service) =>
        {
            service.Restart = "always";
            service.Devices = ["/dev/kvm", "/dev/net/tun"];
            service.CapAdd = ["NET_ADMIN"];
        }
    )
    .WithEnvironment("USERNAME", "PublicVMAdmin")
    .WithEnvironment("WEB", builder.Environment.IsDevelopment() ? "Y" : "N")
    .WithEnvironment("PASSWORD", builder.AddParameter("administrator-password", true))
    .WithEnvironment("WIDTH", "1980")
    .WithEnvironment("HEIGHT", "1080")
    .WithEnvironment("LOGO", "N")
    .WithEnvironment("AUDIO", "Y")
    .WithBindMount("./windows/runner.sh", "/run/runner.sh")
    .WithBindMount(
        "./deep_packet_inspection_utility/deep_packet_inspection_utility.py",
        "/run/deep_packet_inspection_utility.py"
    )
    .WithBindMount("./deep_packet_inspection_utility/index.html", "/run/index.html")
    .WithBindMount("./deep_packet_inspection_utility/cert", "/run/mitmproxy-cert")
    .WithBindMount("./deep_packet_inspection_utility/words.json", "/run/words.json")
    .WithBindMount("./windows/oem", "/oem")
    .WithBindMount("./windows/storage", "/storage")
    .WithBindMount("./windows/iso/oem.iso", "/custom.iso")
    .WithContainerRuntimeArgs(
        "--device",
        "/dev/kvm",
        "--device",
        "/dev/net/tun",
        "--cap-add",
        "NET_ADMIN"
    );

var backend = builder
    .AddUvicornApp("backend", "./backend", "server:app")
    .WaitFor(windowsVM)
    .WithHttpEndpoint(env: "PORT")
    .WithExternalHttpEndpoints()
    .WithEnvironment(callback =>
    {
        callback.EnvironmentVariables["RDP_USERNAME_PASSWORD"] = "PublicVMUser";
        callback.EnvironmentVariables["RDP_HOST"] = windowsVM
            .GetEndpoint("rdp")
            .Property(EndpointProperty.Host);
    })
    .WithVirtualEnvironment(".venv");

var frontend = builder
    .AddNextJsApp("frontend", "./frontend")
    .WithEnvironment(
        "BETTER_AUTH_SECRET",
        builder.AddParameter(
            "better-auth-secret",
            new GenerateParameterDefault { MinLength = 1000 },
            true
        )
    )
    .WithHttpEndpoint(env: "PORT")
    .WithEnvironment("BETTER_AUTH_URL", builder.AddParameter("better-auth-url"))
    .WithEnvironment("DISCORD_CLIENT_ID", builder.AddParameter("client-id"))
    .WithEnvironment("DISCORD_CLIENT_SECRET", builder.AddParameter("client-secret", true));

var yarp = builder
    .AddYarp("gateway")
    .WithExternalHttpEndpoints()
    .WithHttpEndpoint(8080)
    .WithConfiguration(config =>
    {
        config.AddRoute(frontend).WithTransformUseOriginalHostHeader().WithTransformForwarded();
        config
            .AddRoute("/vm_api/{**catch-all}", backend.GetEndpoint("http"))
            .WithTransformPathRemovePrefix("/vm_api/");
    });

await builder.Build().RunAsync();
