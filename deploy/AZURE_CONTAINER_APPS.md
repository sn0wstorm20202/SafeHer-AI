# Deploy the SafeHer API to Azure Container Apps

This repository's root `Dockerfile` packages **only the FastAPI backend**. The
Next.js frontend stays on Vercel and calls this API through
`NEXT_PUBLIC_API_BASE_URL`.

## Prerequisites

- An Azure subscription with permission to create a resource group and Container
  Apps resources.
- [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli-windows)
  installed and authenticated with `az login`.
- Run the commands below from the repository root.

## First deployment

Choose globally sensible, lowercase names. `centralindia` is shown as an
example location; use another Azure region if that is more appropriate for your
subscription.

```powershell
az extension add --name containerapp --upgrade
az provider register --namespace Microsoft.App
az provider register --namespace Microsoft.OperationalInsights

$RESOURCE_GROUP = "safeher-rg"
$LOCATION = "centralindia"
$ENVIRONMENT = "safeher-env"
$APP_NAME = "safeher-api"

$FQDN = az containerapp up `
  --name $APP_NAME `
  --resource-group $RESOURCE_GROUP `
  --location $LOCATION `
  --environment $ENVIRONMENT `
  --source . `
  --ingress external `
  --target-port 8000 `
  --query properties.configuration.ingress.fqdn `
  --output tsv

$BACKEND_URL = "https://$FQDN"
$BACKEND_URL
Invoke-RestMethod "$BACKEND_URL/api/v1/health"
```

`az containerapp up` builds the image from the root Dockerfile, creates an Azure
Container Registry and the required Container Apps resources when they do not
exist, pushes the image, and deploys it.

## Configure Gemini securely (optional)

The API works without a Gemini key by returning its built-in safety guidance.
For live Gemini responses, store the key as a Container Apps secret after the
first deployment. Do not put the key in a Dockerfile, a `.env` file committed to
Git, or a Vercel environment variable.

```powershell
$GEMINI_KEY = Read-Host "Paste GEMINI_API_KEY" -AsSecureString
$BSTR = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($GEMINI_KEY)
$PLAIN_GEMINI_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($BSTR)

az containerapp secret set `
  --name $APP_NAME `
  --resource-group $RESOURCE_GROUP `
  --secrets "gemini-api-key=$PLAIN_GEMINI_KEY"

az containerapp update `
  --name $APP_NAME `
  --resource-group $RESOURCE_GROUP `
  --set-env-vars "GEMINI_API_KEY=secretref:gemini-api-key"

Remove-Variable PLAIN_GEMINI_KEY
```

## Connect Vercel to Azure

In **Vercel → Project → Settings → Environment Variables**, add this exact
variable for **Production** (and Preview too if you want preview deployments to
call Azure):

```text
NEXT_PUBLIC_API_BASE_URL=https://<your-container-app-fqdn>
```

Use the exact value printed as `$BACKEND_URL`, without a trailing slash. Then
redeploy the Vercel project. `NEXT_PUBLIC_*` variables are embedded at frontend
build time, so changing it without a redeployment does not update the running
site.

## Redeploy after backend changes

From the repository root, rerun the same command with the existing resources:

```powershell
az containerapp up `
  --name $APP_NAME `
  --resource-group $RESOURCE_GROUP `
  --environment $ENVIRONMENT `
  --source . `
  --ingress external `
  --target-port 8000
```

## Verify and troubleshoot

```powershell
Invoke-RestMethod "$BACKEND_URL/api/v1/health"
az containerapp logs show --name $APP_NAME --resource-group $RESOURCE_GROUP --follow
```

The expected health response has `status: "ok"`, `models_loaded: true`, and
`wards: 141`.
