# RM Copilot: keep the Azure SQL database awake (no auto-pause, no cold starts).
#
# The free offer can't stop auto-pause (Microsoft Learn: "The auto-pause delay is fixed and
# can't be changed"), so this script moves the database to the provisioned Basic tier (5 DTU),
# which never pauses. Basic in southafricanorth: about USD 0.235 (R4.12) a day, list price.
#
# Two separate updates, as Microsoft recommends when leaving the free offer:
#   1. turn off the free offer (PERMANENT: this database can never return to the free tier)
#   2. change the tier to Basic, 5 DTU, 2 GB max size (the data is about 27 MB)
# Safe to re-run: each step checks the current state first.
#
# REVERSE (back to serverless with auto-pause; paid serverless rates, the free allowance does not come back):
#   az sql db update --resource-group $ResourceGroup --server $SqlServer --name $SqlDatabase `
#       --edition GeneralPurpose --compute-model Serverless --family Gen5 --capacity 1 `
#       --min-capacity 0.5 --auto-pause-delay 60 --max-size 32GB
# Basic on its own, left running, costs about USD 7 a month; that may be cheaper than the reverse.

. "$PSScriptRoot\00_config.ps1"

function Assert-Ok($step) {
    if ($LASTEXITCODE -ne 0) {
        Write-Host "FAILED at: $step" -ForegroundColor Red
        exit 1
    }
}

Write-Host "1/4 Selecting subscription..."
az account set --subscription $SubscriptionId
Assert-Ok "select subscription (run az login first?)"

Write-Host "2/4 Reading the database's current settings..."
$db = az sql db show --resource-group $ResourceGroup --server $SqlServer --name $SqlDatabase | ConvertFrom-Json
Assert-Ok "read database"
Write-Host "    sku $($db.currentSku.name), free offer $($db.useFreeLimit), auto-pause $($db.autoPauseDelay) min"

Write-Host "3/4 Turning off the free offer (permanent)..."
if ($db.useFreeLimit) {
    az sql db update --resource-group $ResourceGroup --server $SqlServer --name $SqlDatabase `
        --use-free-limit false --output none
    Assert-Ok "turn off free offer"
} else {
    Write-Host "    already off"
}

Write-Host "4/4 Moving to Basic (5 DTU, never pauses)..."
if ($db.currentSku.name -ne "Basic") {
    az sql db update --resource-group $ResourceGroup --server $SqlServer --name $SqlDatabase `
        --edition Basic --service-objective Basic --max-size 2GB --output none   # --capacity 5 fails: CLI matches it against Gen5
    Assert-Ok "move to Basic"
} else {
    Write-Host "    already Basic"
}

az sql db show --resource-group $ResourceGroup --server $SqlServer --name $SqlDatabase `
    --query "{name:name, sku:currentSku.name, dtu:currentSku.capacity, free:useFreeLimit, autoPause:autoPauseDelay, status:status}" --output table
Write-Host "Done." -ForegroundColor Green
