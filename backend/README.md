Ne felejtd el mindehová a parancsot: és a .env-t beletenni 
```
npm i 
```


# A szerver Elinditásához a tűzfal bekapcsolása:
```
sudo ufw allow 3000/tcp
sudo ufw allow 4200/tcp
```

# A szerver Leálitásához a tűzfal lekapcsolása:
```
sudo ufw delete allow 3000/tcp
sudo ufw delete allow 4200/tcp
```

## kikapcsolás  `sudo ufw disable`
## status `sudo ufw status` 






# Szerver futtatása Windows 11-en (tűzfal beállítás)

> Minden parancsot **rendszergazdaként** indított PowerShellben futtass!

## A szerver elindításához: portok megnyitása

```powershell
New-NetFirewallRule -DisplayName "Projekt 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
New-NetFirewallRule -DisplayName "Projekt 4200" -Direction Inbound -Protocol TCP -LocalPort 4200 -Action Allow
```

## A szerver leállításához: portok lezárása (szabályok törlése)

```powershell
Remove-NetFirewallRule -DisplayName "Projekt 3000"
Remove-NetFirewallRule -DisplayName "Projekt 4200"
```

## Státusz / szabályok ellenőrzése

```powershell
Get-NetFirewallRule -DisplayName "Projekt*" | Format-Table DisplayName, Enabled, Direction, Action
```

## Tűzfal teljes kikapcsolása (nem ajánlott)

```powershell
Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled False
```

## Tűzfal visszakapcsolása

```powershell
Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled True
```

## Tűzfal állapota

```powershell
Get-NetFirewallProfile | Format-Table Name, Enabled
```

## Hasznos tudnivalók

- Az IP-címed megtudása, hogy más eszközről elérd: `ipconfig` (keresd az **IPv4-cím** sort)
- Elérés másik eszközről: `http://<IPv4-cím>:4200`
- Ha a hálózatod **Nyilvános** profilú, érdemes **Magánra** állítani: Beállítások → Hálózat és internet → Wi-Fi/Ethernet → *Hálózati profil típusa*
- Angular fejlesztői szervert így indíts, hogy kívülről is elérhető legyen: `ng serve --host 0.0.0.0`
- A backend (3000-es port) is figyeljen `0.0.0.0`-n, ne csak `localhost`-on 